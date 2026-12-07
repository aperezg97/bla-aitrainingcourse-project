#!/usr/bin/env node
// SessionEnd hook: saves the lessons of the session that just ended into the memory bank.
//
// 1. Reads the session transcript (JSONL) and condenses it into a plain-text digest
//    (user prompts, assistant text, tool calls, tool errors) so the agent reads less.
// 2. Spawns a detached, headless `claude -p --agent session-lessons` run that reads the digest
//    and updates .claude/memory/lessons_learned.md. Detached so it survives the CLI exiting
//    (SessionEnd hooks have a short timeout and can't block exit).
//
// Guards: skips the headless child's own SessionEnd (env SESSION_LESSONS_CHILD), skips tiny
// sessions, and never throws (a failing hook must not break session exit).
// Log: .claude/memory/.lessons/lessons.log

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const MIN_USER_PROMPTS = 2;      // sessions with fewer real prompts are skipped
const MAX_DIGEST_CHARS = 120000; // keep the tail if the digest is larger
const MAX_BLOCK_CHARS = 1500;    // truncate each individual message/tool block

function readStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

const clip = (s, n = MAX_BLOCK_CHARS) => {
  s = String(s ?? '').trim();
  return s.length > n ? s.slice(0, n) + ' …[truncated]' : s;
};

function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map(b => (typeof b === 'string' ? b : b.type === 'text' ? b.text : '')).join('\n');
}

function buildDigest(transcriptPath) {
  const lines = fs.readFileSync(transcriptPath, 'utf8').split('\n');
  const out = [];
  let prompts = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.isMeta || e.isSidechain) continue;
    const c = e.message && e.message.content;

    if (e.type === 'user') {
      if (Array.isArray(c) && c.some(b => b.type === 'tool_result')) {
        for (const b of c) {
          if (b.type === 'tool_result' && b.is_error) out.push(`[TOOL ERROR] ${clip(textOf(b.content), 800)}`);
        }
        continue;
      }
      const t = textOf(c).trim();
      if (!t || t.startsWith('<system-reminder>') || t.startsWith('<local-command')) continue;
      prompts++;
      out.push(`\n## USER\n${clip(t)}`);
    } else if (e.type === 'assistant' && Array.isArray(c)) {
      for (const b of c) {
        if (b.type === 'text' && b.text.trim()) out.push(`\n## ASSISTANT\n${clip(b.text)}`);
        else if (b.type === 'tool_use') {
          const i = b.input || {};
          const target = i.file_path || i.notebook_path || i.command || i.pattern || i.description || '';
          out.push(`[TOOL ${b.name}] ${clip(target, 300)}`);
        }
      }
    }
  }

  let digest = out.join('\n');
  if (digest.length > MAX_DIGEST_CHARS) digest = '…[earlier part omitted]\n' + digest.slice(-MAX_DIGEST_CHARS);
  return { digest, prompts };
}

function main() {
  if (process.env.SESSION_LESSONS_CHILD) return; // the headless lessons run itself ending
  const input = readStdin();
  if (!input.transcript_path || !fs.existsSync(input.transcript_path)) return;

  const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const memDir = path.join(projectDir, '.claude', 'memory');
  if (!fs.existsSync(memDir)) return;

  const workDir = path.join(memDir, '.lessons');
  fs.mkdirSync(workDir, { recursive: true });
  const logPath = path.join(workDir, 'lessons.log');
  const log = msg => fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`);

  const { digest, prompts } = buildDigest(input.transcript_path);
  if (prompts < MIN_USER_PROMPTS) {
    log(`skip session ${input.session_id}: only ${prompts} user prompt(s)`);
    return;
  }

  // Digest goes to the OS temp dir so it never pollutes the memory bank.
  const digestPath = path.join(os.tmpdir(), `claude-session-digest-${input.session_id || Date.now()}.md`);
  fs.writeFileSync(digestPath, `# Session ${input.session_id} (ended: ${input.reason})\n${digest}\n`);

  const today = new Date().toISOString().slice(0, 10);
  const prompt =
    `Today is ${today}. A session just ended. Read the transcript digest at "${digestPath.replace(/\\/g, '/')}" ` +
    `and save its lessons to .claude/memory/lessons_learned.md following your instructions.`;

  const args = [
    '-p', prompt,
    '--agent', 'session-lessons',
    '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Read,Write,Edit,Glob,Grep',
    '--no-session-persistence',
  ];

  log(`start session ${input.session_id} (${prompts} prompts, ${digest.length} chars) -> ${digestPath}`);
  const fd = fs.openSync(logPath, 'a');
  const child = spawn('claude', args, {
    cwd: projectDir,
    detached: true,
    windowsHide: true,
    shell: process.platform === 'win32', // resolves claude.cmd/.exe on Windows
    stdio: ['ignore', fd, fd],
    env: { ...process.env, SESSION_LESSONS_CHILD: '1' },
  });
  child.unref();
}

try { main(); } catch (err) {
  try { process.stderr.write(`session-lessons-end hook: ${err.message}\n`); } catch {}
}
process.exit(0);
