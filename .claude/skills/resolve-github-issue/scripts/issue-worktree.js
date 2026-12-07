#!/usr/bin/env node
// Deterministic helpers for the resolve-github-issue skill.
// Prints one JSON object on stdout. Exit 0 = ok, exit 1 = error (JSON has "error").
//
//   node issue-worktree.js parse  <issue> [--base <branch>]
//       Validates the arguments and finds the repo root.
//       <issue> may be 12, #12 or https://github.com/<owner>/<repo>/issues/12
//
//   node issue-worktree.js create <issue> --base <branch> --title "<issue title>"
//       Fetches the base branch from origin and creates (or reuses) a worktree on
//       branch issue-<N>-<slug> at <repo-root>/.claude/worktrees/issue-<N>.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DEFAULT_BASE = 'develop';

function out(obj, code = 0) {
  process.stdout.write(JSON.stringify(obj, null, 2) + '\n');
  process.exit(code);
}
const fail = (error, extra = {}) => out({ ok: false, error, ...extra }, 1);

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function tryGit(args, cwd) {
  try { return { ok: true, out: git(args, cwd) }; } catch (e) { return { ok: false, out: String(e.stderr || e.message).trim() }; }
}

function parseArgs(argv) {
  const [cmd, issueArg, ...rest] = argv;
  const opts = { cmd, issueArg, base: DEFAULT_BASE, title: '' };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--base') opts.base = rest[++i];
    else if (rest[i] === '--title') opts.title = rest[++i];
    else fail(`Unknown argument: ${rest[i]}`);
  }
  return opts;
}

function parseIssue(arg) {
  if (!arg) return null;
  const s = String(arg).trim();
  let m = s.match(/^#?(\d+)$/);
  if (m) return { number: Number(m[1]), repoFromUrl: null };
  m = s.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)\/?$/);
  if (m) return { number: Number(m[3]), repoFromUrl: `${m[1]}/${m[2]}` };
  return null;
}

function validBranchName(name, cwd) {
  return !!name && tryGit(['check-ref-format', '--branch', name], cwd).ok;
}

function repoRoot() {
  // Use the common git dir so this works from inside a worktree too.
  const r = tryGit(['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (!r.ok) fail('Not inside a git repository.');
  return path.dirname(r.out);
}

function originRepo(root) {
  const r = tryGit(['remote', 'get-url', 'origin'], root);
  if (!r.ok) return null;
  const m = r.out.match(/github\.com[:/]([\w.-]+)\/([\w.-]+?)(\.git)?$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

function slugify(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

function cmdParse(opts) {
  const issue = parseIssue(opts.issueArg);
  if (!issue) fail(`Invalid issue "${opts.issueArg ?? ''}". Use 12, #12 or a GitHub issue URL.`);
  const root = repoRoot();
  if (!validBranchName(opts.base, root)) fail(`Invalid base branch name "${opts.base}".`);
  const repo = originRepo(root);
  if (!repo) fail('The origin remote is missing or is not a GitHub repository.', { root });
  if (issue.repoFromUrl && issue.repoFromUrl.toLowerCase() !== repo.toLowerCase()) {
    fail(`The issue URL points to ${issue.repoFromUrl}, but origin is ${repo}.`, { root, repo });
  }
  const remoteBase = tryGit(['ls-remote', '--heads', 'origin', opts.base], root);
  const baseExists = remoteBase.ok && remoteBase.out.length > 0;
  // origin/HEAD is often unset locally, so ask the remote.
  const symref = tryGit(['ls-remote', '--symref', 'origin', 'HEAD'], root);
  const defaultBranch = symref.ok ? (symref.out.match(/^ref: refs\/heads\/(\S+)\s+HEAD/m) || [])[1] || null : null;
  out({
    ok: true,
    issue: issue.number,
    base: opts.base,
    baseExistsOnOrigin: baseExists,
    originDefaultBranch: defaultBranch,
    repo,
    root,
  });
}

function cmdCreate(opts) {
  const issue = parseIssue(opts.issueArg);
  if (!issue) fail(`Invalid issue "${opts.issueArg ?? ''}".`);
  const root = repoRoot();
  if (!validBranchName(opts.base, root)) fail(`Invalid base branch name "${opts.base}".`);

  const fetch = tryGit(['fetch', 'origin', opts.base], root);
  if (!fetch.ok) fail(`Could not fetch origin/${opts.base}: ${fetch.out}`);

  const slug = slugify(opts.title);
  const branch = slug ? `issue-${issue.number}-${slug}` : `issue-${issue.number}`;
  const wtPath = path.join(root, '.claude', 'worktrees', `issue-${issue.number}`);

  // Reuse an existing worktree for this issue instead of failing.
  const list = git(['worktree', 'list', '--porcelain'], root);
  const norm = p => path.resolve(p).toLowerCase();
  const existing = list.split(/\r?\n\r?\n/).find(block => {
    const line = block.split(/\r?\n/).find(l => l.startsWith('worktree '));
    return line && norm(line.slice(9)) === norm(wtPath);
  });
  if (existing) {
    const b = (existing.match(/^branch refs\/heads\/(.+)$/m) || [])[1] || null;
    out({ ok: true, reused: true, branch: b, worktree: wtPath, base: opts.base });
  }

  const branchExists = tryGit(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], root).ok;
  const args = branchExists
    ? ['worktree', 'add', wtPath, branch]
    : ['worktree', 'add', '-b', branch, wtPath, `origin/${opts.base}`];
  fs.mkdirSync(path.dirname(wtPath), { recursive: true });
  const add = tryGit(args, root);
  if (!add.ok) fail(`git worktree add failed: ${add.out}`, { branch, worktree: wtPath });

  out({ ok: true, reused: false, branchExisted: branchExists, branch, worktree: wtPath, base: opts.base });
}

const opts = parseArgs(process.argv.slice(2));
if (opts.cmd === 'parse') cmdParse(opts);
else if (opts.cmd === 'create') cmdCreate(opts);
else fail('Usage: issue-worktree.js parse|create <issue> [--base <branch>] [--title "<title>"]');
