# Brief: Resolve a GitHub issue end to end

> Capstone S1 artifact. This brief is the source for the `/resolve-github-issue` skill
> (`.claude/skills/resolve-github-issue/SKILL.md`). Each section is tagged with the
> Session 1 prompting principle it applies.

## Task (1. Single responsibility)
Given **one** GitHub issue from `aperezg97/bla-aitrainingcourse-project`, resolve exactly that issue:
plan, implement, verify, commit, push and open a pull request. One issue gives one worktree,
one branch and one PR. No unrelated refactors, renames, formatting sweeps or dependency changes.

Invocation: `/resolve-github-issue <issue> [--base <branch>]`
- `<issue>`: `12`, `#12` or `https://github.com/aperezg97/bla-aitrainingcourse-project/issues/12`
- `--base`: branch to start from and target with the PR (default `develop`)

## Context (2. Context first)
- **Repo:** Angular 22 standalone app, signals, SCSS, Vitest via `ng test`, angular-eslint, Prettier.
  The full conventions are in `CLAUDE.md`. Read it before planning.
- **Patterns to copy:** `src/app/list-page/` (component: `.ts`, `.html`, `.scss`, `.spec.ts`),
  `src/app/app.routes.ts` (routes), `src/app/app.config.ts` (providers).
- **Baseline:** on `develop`, `ng test` gives 6 files and 11 tests passing, and `ng lint` is clean.
  Any new failure comes from the change.
- **Branches:** `master` and `develop` are protected. Work goes on `issue-<N>-<slug>` in a worktree
  at `.claude/worktrees/issue-<N>`.

## Steps (3. Tool directives)
1. **Check the arguments.** Run `node .claude/skills/resolve-github-issue/scripts/issue-worktree.js parse <issue> [--base <b>]`.
   It validates the issue format and the base branch name. If the base branch doesn't exist on origin,
   ask which branch to use, and offer the origin default branch.
2. **Find the repo root.** Use `root` and `repo` from the `parse` output.
3. **Fetch the issue** with the **GitHub MCP** issue-read tool: title, body, labels, comments and
   acceptance criteria. If the GitHub MCP is down, **ask the user** to paste the details. Don't guess.
4. **Fetch the base branch.**
5. **Create the worktree** on a branch named after the issue id. Steps 4 and 5 are one command:
   `node .../issue-worktree.js create <issue> --base <b> --title "<title>"`. It reuses an existing
   worktree for the same issue.
6. **UI items only:** if the issue changes something visible and has no design reference
   (a Figma link, image or mockup), ask for one.
7. **Move the issue to In Progress** on its GitHub Project with `gh project item-edit`. If that fails,
   or the issue is in no project, **warn and carry on**.
8. **Change into the worktree.** From here on, every read, edit and command runs inside it.
9. **Plan.** Explore only what the issue needs. Send wide searches to the `haiku-explorer` subagent.
   Write the plan: summary, numbered acceptance criteria, files to change, tests for each criterion,
   verification commands, risks and out-of-scope items. Ask about real decisions with AskUserQuestion.
   Save the plan to `.claude/memory/plans/issue-<N>.md`. **The user must approve the plan.**
10. **Implement** only the approved plan. Run `npx ng test --watch=false`, `npx ng lint` and
    `npx ng build` in the worktree. Show a change summary (`git diff --stat`, why each file changed,
    test results). **Don't commit until the user approves.**
11. **Commit and push.** Stage the files by name. Use a Conventional Commit:
    `<type>(<scope>): <summary> (#<N>)`, with a body covering what and why plus the decisions, and
    `Refs #<N>`. Then `git push -u origin <branch>`.
12. **Pull request.** Ask the user before creating it. The body has `Closes #<N>`, Summary, Changes,
    Decisions, Verification and the design reference (for UI items).
13. **Log and print a summary.** Append the run to `decisions.md`: date, issue, branch and PR,
    decisions, verification, what broke and the time taken. Then print the issue, branch, worktree,
    commit, push, PR URL, In Progress status and follow-ups.

## Definition of done (4. Measurable exit criteria)
- [ ] Every acceptance criterion in the issue has at least one spec that covers it.
- [ ] `npx ng test --watch=false` exits 0, with no new failures against the baseline.
- [ ] `npx ng lint` reports 0 errors.
- [ ] `npx ng build` succeeds within the budgets.
- [ ] No new dependencies in `package.json`, unless they were approved in the plan.
- [ ] The branch `issue-<N>-<slug>` is pushed, and the PR targets `<base>` with `Closes #<N>`.
- [ ] `decisions.md` has an entry for this run.

## Boundaries (5. Junior persona)
- **Three approval gates:** the plan, the changes (before commit or push), and the PR.
  Silence isn't approval. If you're not sure, ask.
- **Stop and ask** when the issue is ambiguous, lacks acceptance criteria, contradicts `CLAUDE.md`,
  or the plan turns out to be wrong halfway through.
- **Never:** push to `master` or `develop`, force-push, merge the PR, comment on or close the issue,
  or edit files outside `src/` unless the issue asks for it.
- **Never touch secrets:** `.env*`, keys, `credentials*`, `.npmrc` or tokens.
  The `protect-secrets` and `guard-git-push` hooks enforce this. If a hook blocks something,
  report it and don't work around it.
- **Report honestly:** failures that already existed, steps that were skipped (for example the
  In Progress move), and anything that needed manual help.
