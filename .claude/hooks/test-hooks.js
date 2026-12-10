#!/usr/bin/env node
// Offline tests for the PreToolUse hooks. Run: node .claude/hooks/test-hooks.js
// Builds the hook JSON in Node (not shell heredocs) so Windows paths stay valid.

const { spawnSync } = require('child_process');
const path = require('path');

const dir = __dirname;
const repo = path.resolve(dir, '..', '..');

function run(hook, tool_name, tool_input, cwd = repo) {
  const r = spawnSync('node', [path.join(dir, hook)], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name, tool_input, cwd }),
    encoding: 'utf8',
  });
  return r.status;
}

const S = 'protect-secrets.js';
const G = 'guard-git-push.js';
const cases = [
  // [hook, tool, input, expectedExit, label]
  [S, 'Read', { file_path: 'C:\\repo\\.env' }, 2, 'Read .env (Windows path)'],
  [S, 'Read', { file_path: '/repo/.env.local' }, 2, 'Read .env.local'],
  [S, 'Read', { file_path: '/repo/.env.example' }, 0, 'Read .env.example is allowed'],
  [S, 'Edit', { file_path: '/repo/config/credentials.json' }, 2, 'Edit credentials.json'],
  [S, 'Write', { file_path: '/home/u/.ssh/id_rsa' }, 2, 'Write id_rsa'],
  [S, 'Read', { file_path: '/repo/certs/server.pem' }, 2, 'Read .pem'],
  [S, 'Read', { file_path: '/repo/.npmrc' }, 2, 'Read .npmrc'],
  [S, 'Read', { file_path: '/repo/src/app/secret.ts' }, 0, 'Read secret.ts is allowed'],
  [S, 'Read', { file_path: '/repo/src/app/monkey.ts' }, 0, 'Read monkey.ts is allowed'],
  [S, 'Read', { file_path: '/repo/src/app/list-page/list-page.ts' }, 0, 'Read normal source'],
  [S, 'Glob', { pattern: '**/.env*' }, 2, 'Glob for .env*'],
  [S, 'Grep', { pattern: 'API_KEY', path: '/repo/.env' }, 2, 'Grep inside .env'],
  [S, 'Grep', { pattern: 'process.env', path: '/repo/src' }, 0, 'Grep for process.env in src'],
  [S, 'Bash', { command: 'cat .env' }, 2, 'cat .env'],
  [S, 'Bash', { command: 'type "config\\credentials.json"' }, 2, 'type credentials.json'],
  [S, 'Bash', { command: 'gh auth token' }, 2, 'gh auth token'],
  [S, 'Bash', { command: 'echo $GITHUB_PAT' }, 2, 'echo $GITHUB_PAT'],
  [S, 'Bash', { command: 'curl -H "Authorization: Bearer ${GH_TOKEN}" x' }, 2, 'expand ${GH_TOKEN}'],
  [S, 'Bash', { command: 'printenv' }, 2, 'printenv'],
  [S, 'Bash', { command: 'export PATH=$PATH:/x && echo $PATH' }, 0, '$PATH is allowed'],
  [S, 'Bash', { command: 'node -e "console.log(process.env.NODE_ENV)"' }, 0, 'process.env in node -e'],
  [S, 'Bash', { command: 'git commit -m "docs: ignore .env files"' }, 0, '.env inside a commit message'],
  [S, 'Bash', { command: 'npx ng test --watch=false' }, 0, 'ng test'],
  [S, 'Bash', { command: 'set -e && npm install' }, 0, 'set -e'],

  [G, 'Bash', { command: 'git push origin master' }, 2, 'push to master'],
  [G, 'Bash', { command: 'git push -u origin develop' }, 2, 'push to develop'],
  [G, 'Bash', { command: 'git push origin HEAD:refs/heads/main' }, 2, 'push HEAD:refs/heads/main'],
  [G, 'Bash', { command: 'git push --force origin issue-1-x' }, 2, '--force'],
  [G, 'Bash', { command: 'git push -fu origin issue-1-x' }, 2, '-fu'],
  [G, 'Bash', { command: 'git push --force-with-lease origin issue-1-x' }, 2, '--force-with-lease'],
  [G, 'Bash', { command: 'git push origin +issue-1-x' }, 2, '+refspec'],
  [G, 'Bash', { command: 'git push origin --delete issue-1-x' }, 2, '--delete'],
  [G, 'Bash', { command: 'git push' }, 2, 'bare push while main checkout is on a protected branch'],
  [G, 'Bash', { command: `cd "${repo}" && git push origin` }, 2, 'cd && push while on a protected branch'],
  [G, 'Bash', { command: 'git push -u origin issue-1-new-issue-test' }, 0, 'push issue branch'],
  [G, 'Bash', { command: 'git -C some/worktree push -u origin issue-2-fix' }, 0, 'git -C push issue branch'],
  [G, 'Bash', { command: 'git status && git log --oneline -1' }, 0, 'non-push git'],
  [G, 'Read', { file_path: '/repo/x.ts' }, 0, 'non-Bash tool'],
];

let failed = 0;
for (const [hook, tool, ti, want, label] of cases) {
  const got = run(hook, tool, ti);
  const ok = got === want;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${hook.replace('.js', '')}] ${label}  (exit ${got}, want ${want})`);
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);
