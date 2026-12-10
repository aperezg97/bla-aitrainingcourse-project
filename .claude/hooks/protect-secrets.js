#!/usr/bin/env node
// PreToolUse hook: blocks reading, searching, editing or printing secret files and tokens.
// Matcher: Read|Edit|Write|MultiEdit|NotebookEdit|Grep|Glob|Bash
// Exit 2 = block (stderr goes to Claude as the reason). Exit 0 = allow.
// Fails open on malformed input so a hook bug never bricks the session; the policy itself is strict.

const fs = require('fs');

// Template files are fine to read: they hold placeholders, not secrets.
const SAFE_SUFFIX = /\.(example|sample|template|dist)$/i;

// Basename patterns for secret files.
const SECRET_NAMES = [
  /^\.env(\..+)?$/i,              // .env, .env.local, .env.production
  /\.(pem|key|pfx|p12|jks|keystore|asc)$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
  // credentials.json, secrets.yaml (data files only, so secret.ts or credentials.component.ts are fine)
  /^(credentials?|secrets?)(\.(json|ya?ml|toml|ini|txt|xml|env|config|properties))?$/i,
  /^\.npmrc$/i,
  /^\.netrc$/i,
  /^\.git-credentials$/i,
  /^\.pgpass$/i,
];

function isSecretPath(p) {
  if (!p || typeof p !== 'string') return false;
  const base = p.replace(/\\/g, '/').replace(/\/+$/, '').split('/').pop();
  if (SAFE_SUFFIX.test(base)) return false;
  return SECRET_NAMES.some(re => re.test(base));
}

// Shell words that point at a secret file, e.g. `cat .env`, `type config\credentials.json`.
function bashTouchesSecretFile(cmd) {
  const words = cmd.match(/"[^"]*"|'[^']*'|[^\s|;&<>()]+/g) || [];
  return words
    .map(w => w.replace(/^["']|["']$/g, '').replace(/^[<>]+/, ''))
    .find(w => isSecretPath(w) || /(^|\/)\*?\.env\*?$/.test(w));
}

const BASH_SECRET_COMMANDS = [
  { re: /\bgh\s+auth\s+token\b/, why: 'prints the GitHub token' },
  { re: /\bgh\s+auth\s+status\b[^\n]*--show-token/, why: 'prints the GitHub token' },
  { re: /\bgit\s+config\b[^\n]*credential/, why: 'reads git credentials' },
  { re: /\bgit\s+credential\b/, why: 'reads git credentials' },
  { re: /(^|[;&|]\s*)(printenv|env|set)\s*($|[;&|])/m, why: 'dumps every environment variable' },
  // $GITHUB_PAT, ${GH_TOKEN}, $env:NPM_TOKEN; whole _-separated segments only, so $PATH is fine.
  { re: /\$(\{|env:)?([A-Za-z0-9]+_)*(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PAT)(_[A-Za-z0-9]+)*\b/, why: 'expands a secret environment variable' },
];

function block(reason) {
  process.stderr.write(
    `BLOCKED by protect-secrets hook: ${reason}\n` +
      'Secrets must never enter the context. If the task truly needs this, ask the user to do it themselves.\n'
  );
  process.exit(2);
}

let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
} catch {
  process.exit(0);
}

const tool = input.tool_name || '';
const ti = input.tool_input || {};

if (tool === 'Bash') {
  const cmd = String(ti.command || '');
  const file = bashTouchesSecretFile(cmd);
  if (file) block(`the command references the secret file "${file}".`);
  const hit = BASH_SECRET_COMMANDS.find(c => c.re.test(cmd));
  if (hit) block(`the command ${hit.why}.`);
} else if (tool === 'Grep' || tool === 'Glob') {
  for (const v of [ti.path, ti.glob, ti.pattern && tool === 'Glob' ? ti.pattern : null]) {
    if (isSecretPath(v) || (typeof v === 'string' && /(^|[\/\\])\.env(\*|\.\*)?$/i.test(v))) {
      block(`${tool} targets the secret file pattern "${v}".`);
    }
  }
} else {
  const p = ti.file_path || ti.notebook_path || ti.path;
  if (isSecretPath(p)) block(`${tool} on the secret file "${p}".`);
}

process.exit(0);
