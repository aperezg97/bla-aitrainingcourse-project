---
name: resolve-github-issue
description: Resolve a GitHub issue end to end in an isolated git worktree. Reads the issue through the GitHub MCP, plans the fix with the user, implements the approved plan, then commits, pushes and opens a pull request, each only after explicit user approval. Use when the user runs /resolve-github-issue <issue> or asks to "resolve", "work on" or "fix" GitHub issue #N.
argument-hint: <issue #|number|URL> [--base <branch>]
disable-model-invocation: true
---

# Resolve a GitHub issue

Input: `$ARGUMENTS`. The first token is the issue (`12`, `#12` or a full issue URL). It's optional
and can be followed by `--base <branch>` (default `develop`).

Helper script, run with Node: `.claude/skills/resolve-github-issue/scripts/issue-worktree.js`
(call it `SCRIPT` below; always use its absolute path under the repo root).

## Ground rules (apply to every step)
- **Three approval gates:** (1) the plan, (2) the changes, before any commit or push, and (3) PR creation.
  Never skip a gate or treat silence as approval. If the user rejects at a gate, revise and ask again.
- After Step 8, **every** file read, edit and command happens inside the worktree. Use absolute paths
  under `WORKTREE` for Read, Edit and Write, and run Bash as `cd "WORKTREE" && ...`.
- Never push to the base branch. Never force-push. Never merge the PR.
  (The `guard-git-push` hook enforces this.)
- Never read or print `.env` files, credentials or tokens. (The `protect-secrets` hook enforces this.)
  If a hook blocks a command, don't try to work around it. Report it and ask the user.
- If a step fails and these instructions don't say to carry on, stop, report the error and ask the user.

---

## Step 1: Check the arguments
Run `node SCRIPT parse <issue> --base <base>` (omit `--base` when it wasn't given).
- `ok: false`: show the `error`, explain the expected format (`/resolve-github-issue 12 [--base develop]`)
  and stop.
- `baseExistsOnOrigin: false`: tell the user that `origin/<base>` doesn't exist and ask which branch to use.
  Offer `originDefaultBranch` as the first option. Then re-run `parse` with the chosen branch.

## Step 2: Find the repo root
Take `root` and `repo` (`owner/name`) from the `parse` output. Call them `ROOT` and `REPO`.

## Step 3: Fetch the GitHub issue
Use the **GitHub MCP** issue-read tool, for example `mcp__github__issue_read` (method `get`) or
`mcp__github__get_issue`. If its schema isn't loaded, load it with ToolSearch (`+github issue`).
Collect the title, body, labels, state, assignees, comments and any acceptance criteria.
- If the GitHub MCP is unavailable or the call fails, say so and **ask the user to paste** the issue
  title, description, acceptance criteria and labels. Don't guess the content.
- If the issue is closed, warn and ask whether to continue.

## Steps 4 and 5: Fetch the base branch and create the worktree
Run both with one command:
`node SCRIPT create <issue> --base <base> --title "<issue title>"`.
It fetches `origin/<base>` and creates branch `issue-<N>-<slug>` at
`ROOT/.claude/worktrees/issue-<N>`, or reuses the worktree if it already exists.
Record `branch` and `worktree` (call it `WORKTREE`). If it reused one, tell the user
and show `git -C "WORKTREE" status --short` before going on.

## Step 6: UI items only, get a design reference
The issue is a UI item if a label matches ui, frontend, design or ux, or if it asks for a visible change
(a page, component, layout, style or copy).
If it's a UI item and the issue has no design reference (a Figma link, image or mockup), ask the user
for one, with "No design reference, follow existing components" as an option. Keep the answer as `DESIGN_REF`.

## Step 7: Move the issue to In Progress
Best effort. **Never stop the skill here.**
1. Run `gh issue view <N> -R REPO --json projectItems`. If the issue belongs to a GitHub Project,
   set its Status field to "In Progress" with `gh project item-edit` (look up the project, field and
   option IDs with `gh project field-list` / `gh project item-list`).
2. If the issue is in no project, or the update fails (for example the token is missing the `project`
   scope: `gh auth refresh -s project`), **warn and carry on**.

## Step 8: Change into the worktree
Run `cd "WORKTREE" && git status --short && git log --oneline -1` to confirm the folder, branch and base.
From here on, follow the worktree ground rule.

## Step 9: Plan (approval gate 1)
1. Explore only what the issue needs. For searches that sweep many files, delegate to the
   `haiku-explorer` subagent and keep only its summary.
2. Write the plan:
   - Summary of the issue, in your own words
   - Acceptance criteria, numbered. Mark any you derived yourself.
   - Files to change or create, with the reason for each
   - Tests to add or change, mapped to each acceptance criterion
   - Verification commands (Step 10)
   - Risks, assumptions, and what's out of scope
3. Ask the user (AskUserQuestion) about real decisions or ambiguity. Don't ask about things the code answers.
4. Save the plan to `ROOT/.claude/memory/plans/issue-<N>.md` so it survives `/compact` or a new session.
5. **Ask for explicit approval.** Revise until the user approves. Don't edit files before approval.

## Step 10: Implementation (approval gate 2)
1. Implement **only** the approved plan, matching existing code patterns (see `CLAUDE.md`).
   If the plan turns out to be wrong, stop and agree on a change with the user first.
2. Verify inside the worktree. Install dependencies first if `node_modules` is missing (`npm install`;
   not `npm ci`, because `package-lock.json` is gitignored and a new worktree has none):
   - `npx ng test --watch=false`
   - `npx ng lint`
   - `npx ng build`
   Fix the failures your change caused. Report any failures that already existed; don't hide them.
3. Show a summary of the changes: `git diff --stat`, what changed in each file and why, the test results,
   and any deviations from the plan.
4. **Don't commit.** Ask for approval to commit and push. If changes are requested, apply them, re-verify
   and ask again.

## Step 11: Commit and push (after approval)
1. Stage only the files from the approved change, by name (no `git add -A`). Review
   `git diff --cached --stat` first.
2. Commit with a Conventional Commit message: `<type>(<scope>): <summary> (#<N>)`, a body explaining
   what and why plus the key decisions, and the line `Refs #<N>`.
3. Push: `git push -u origin <branch>`. If the push is rejected, report it and stop. Don't force-push.

## Step 12: Pull request (approval gate 3)
Ask the user: "Create the PR from `<branch>` into `<base>` now?"
- **Yes:** create it with the GitHub MCP create-pull-request tool, or `gh pr create -R REPO --base <base>
  --head <branch> --title "<title>" --body-file <tmpfile>`. The body must include:
  - `Closes #<N>`
  - **Summary**: what changed and why
  - **Changes**: a short list for each file or area
  - **Decisions**: the choices made at the plan and implementation gates, with alternatives rejected
  - **Verification**: the commands run and their results
  - **Design reference**: `DESIGN_REF`, for UI items
  - The final line `🤖 Generated with [Claude Code](https://claude.com/claude-code)`
- **No:** print the `gh pr create` command so the user can run it later.

## Step 13: Log and print a summary
1. Append an entry to `ROOT/decisions.md` (the kit's run log). Create the file if it's missing.
   ```
   ## <YYYY-MM-DD> Issue #<N>: <title>
   - Branch / PR: <branch> / <PR URL or "not created">
   - Decisions: <bullets>
   - Verification: <test/lint/build results>
   - What broke / needed manual help: <honest notes, or "nothing">
   - Time: <start to end, if known>
   ```
2. Print the final summary: issue, branch, worktree path, commit SHA, push status, PR URL, the In Progress
   status (done or warned), and follow-ups. Remind the user to remove the worktree after merge:
   `git worktree remove .claude/worktrees/issue-<N>`.
