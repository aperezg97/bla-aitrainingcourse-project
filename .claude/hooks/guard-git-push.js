#!/usr/bin/env node
// PreToolUse hook (matcher: Bash): blocks force-pushes and pushes to protected branches.
// Work must go through an issue-<N>-<slug> branch and a pull request.
// Exit 2 = block (stderr goes to Claude as the reason). Exit 0 = allow.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PROTECTED = new Set(['master', 'main', 'develop']);

function block(reason) {
  process.stderr.write(
    `BLOCKED by guard-git-push hook: ${reason}\n` +
      'Push the issue branch instead (git push -u origin <issue-branch>) and open a PR.\n'
  );
  process.exit(2);
}

function currentBranch(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

const unquote = s => s.replace(/^["']|["']$/g, '');

let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
} catch {
  process.exit(0);
}
if (input.tool_name !== 'Bash') process.exit(0);

const command = String((input.tool_input || {}).command || '');
let cwd = input.cwd || process.cwd();

// Walk the command segment by segment so `cd <dir> && git push` uses the right folder.
for (const segment of command.split(/&&|\|\||;|\n/)) {
  const words = segment.trim().match(/"[^"]*"|'[^']*'|\S+/g) || [];
  if (!words.length) continue;

  if (words[0] === 'cd' && words[1]) {
    cwd = path.resolve(cwd, unquote(words[1]));
    continue;
  }
  if (words[0] !== 'git') continue;

  // Skip git's global options (-C <dir>, -c k=v, --no-pager ...) to find the subcommand.
  let i = 1;
  let gitCwd = cwd;
  while (i < words.length && words[i].startsWith('-')) {
    if (words[i] === '-C') { gitCwd = path.resolve(cwd, unquote(words[i + 1] || '')); i += 2; }
    else if (words[i] === '-c') i += 2;
    else i += 1;
  }
  if (words[i] !== 'push') continue;

  const args = words.slice(i + 1).map(unquote);
  if (args.some(a => /^(--force|--force-with-lease|--force-if-includes)(=.*)?$/.test(a) || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a))) {
    block('force-pushing is not allowed.');
  }
  if (args.some(a => a === '--mirror' || a === '--all' || a === '--delete' || a === '-d')) {
    block(`"git push ${args.join(' ')}" can overwrite or delete remote branches.`);
  }

  const positional = args.filter(a => !a.startsWith('-'));
  const refspecs = positional.slice(1); // first positional is the remote
  if (refspecs.length === 0) {
    const branch = currentBranch(gitCwd);
    if (branch && PROTECTED.has(branch)) block(`the current branch "${branch}" is protected.`);
    continue;
  }
  for (const spec of refspecs) {
    const dest = spec.replace(/^\+/, '').split(':').pop().replace(/^refs\/heads\//, '');
    if (spec.startsWith('+')) block(`"${spec}" is a force refspec.`);
    if (PROTECTED.has(dest)) block(`pushing to the protected branch "${dest}".`);
    if (dest === 'HEAD') {
      const branch = currentBranch(gitCwd);
      if (branch && PROTECTED.has(branch)) block(`HEAD is the protected branch "${branch}".`);
    }
  }
}

process.exit(0);
