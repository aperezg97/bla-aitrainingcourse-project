# CLAUDE.md: shared-library

Angular app used as the sandbox for the "Automate Your Week" capstone. Work arrives as GitHub
issues on `aperezg97/bla-aitrainingcourse-project` and is resolved with the
`/resolve-github-issue` skill (one issue, one worktree, one branch, one PR).

## Tech stack
| Layer | Choice |
|---|---|
| Framework | Angular 22: standalone components (no NgModules), signals, `provideRouter` |
| Language | TypeScript 6 (`tsconfig.json`; not `strict`, but `noImplicitReturns` and `noImplicitOverride` are on) |
| Styles | SCSS: one `.scss` per component, global `src/styles.scss` |
| Unit tests | Vitest through the Angular builder (`@angular/build:unit-test`), with TestBed |
| Lint / format | angular-eslint (TS + template + accessibility rules), Prettier (`printWidth` 100, single quotes) |
| Package manager | npm (`angular.json` `cli.packageManager`). Node 24 |

## Commands
```bash
npm install                  # install dependencies (package-lock.json is gitignored, so not npm ci)
npx ng serve                 # dev server at http://localhost:4200
npx ng test --watch=false    # unit tests, single run (baseline: 6 files, 11 tests, all green)
npx ng lint                  # eslint on src/**/*.ts and src/**/*.html (baseline: clean)
npx ng build                 # production build with budgets (500kB warn / 1MB error initial)
```
Definition of done for any change: test, lint and build all pass.

## Code conventions (match the existing components)
- One folder per component in `src/app/<kebab-name>/`: `<name>.ts`, `.html`, `.scss`, `.spec.ts`.
- Class names have **no `Component` suffix** (`ListPage` in `list-page.ts`). Selector prefix is `app-`,
  kebab-case (enforced by eslint).
- Use `templateUrl` and `styleUrl` (singular), and list dependencies in `imports: []`.
- Templates use built-in control flow (`@if`, `@for` with `track`, `@switch`). Never `*ngIf` or `*ngFor`.
- State lives in `signal()` / `computed()`. Mark template-only members `protected`, and constants `readonly`.
- Routes go in `src/app/app.routes.ts`, providers in `src/app/app.config.ts`.
- Specs follow `list-page.spec.ts`: `TestBed.configureTestingModule({ imports: [X] })`, then
  `await fixture.whenStable()`, then assert on `fixture.nativeElement`. Use `vi.fn()` / `vi.spyOn()`
  for mocks. Never Jasmine or Jest APIs.
- Templates must pass the accessibility lint rules: labels, alt text, keyboard handlers with click handlers.

## Never-ever rules
1. **Never read, print or edit secrets**: `.env*`, keys and certificates, `credentials*`, `.npmrc`,
   tokens. A PreToolUse hook blocks this.
2. **Never push to `master` or `develop`, and never force-push.** All work goes through an
   `issue-<N>-<slug>` branch and a PR. A PreToolUse hook blocks this.
3. **Never commit, push, comment on an issue or open a PR without explicit user approval**,
   and never merge a PR.
4. **Never add a dependency** unless the issue asks for one and the user has approved it in the plan.

## Out of scope
- Anything outside `src/` (build config, `angular.json`, tsconfig, lint config) unless the issue asks for it.
- E2E tests: no framework is installed (`ng e2e` isn't configured).
- `.claude/` plugin files named `neo-*`. They're generated, so don't edit them.

## Kit map (capstone)
| Block | Where |
|---|---|
| Brief (S1) | `prompts/brief.md` |
| Workspace rules (S2) | this file |
| Skill + hooks (S3) | `.claude/skills/resolve-github-issue/`, `.claude/hooks/`, `.claude/settings.json` |
| Subagent + memory (S4) | `.claude/agents/haiku-explorer.md`, `decisions.md` (run log), `.claude/memory/plans/` |
| MCP (S5) | `.mcp.json` (GitHub MCP; token from the `GITHUB_PAT` env var) |
