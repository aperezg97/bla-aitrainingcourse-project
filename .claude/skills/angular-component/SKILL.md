---
name: angular-component
description: Generate a new Angular component plus its unit test in any Angular project, matching the conventions of existing components and specs in that project. Use when asked to create, scaffold, or add an Angular component (e.g. "create a user-card component", "add a component for X with tests").
argument-hint: <component-name> [target-folder] [short description of what it does]
---

# Angular Component Generator

Create a component **and** its unit test that look like they were written by the same team as the rest of the codebase. Never apply generic Angular defaults when the project shows a different convention — the project always wins.

Input: `$ARGUMENTS` — component name (required), optional target folder, optional purpose. If the name is missing, ask for it. Everything else, infer from the project.

---

## Step 1 — Read project configuration

Read these (skip any that don't exist):

| File | What to extract |
|---|---|
| `package.json` | `@angular/core` version; test stack (`karma`/`jasmine-core`, `jest`, `vitest`, `@testing-library/angular`, `ng-mocks`, `@ngneat/spectator`) |
| `angular.json` / `project.json` (Nx) | Project `prefix`; `schematics` defaults (`style`, `standalone`, `changeDetection`, `skipTests`, `inlineTemplate`, `inlineStyle`, `type`); test builder |
| `tsconfig*.json` | `strict`, `strictNullChecks` — affects whether to use `!`/`?` and null checks |
| `.eslintrc*` / `eslint.config.*` | Selector prefix/style rules, member-ordering, naming rules |

If multiple Angular projects exist (workspace/monorepo), determine which one the target folder belongs to and use **that** project's config.

## Step 2 — Study sibling components (the most important step)

1. Pick **3 reference components**: prefer ones in the target folder or its nearest parent, then the most recently modified ones elsewhere in the same project. Avoid obviously legacy/deprecated folders.
   ```bash
   # find candidates (adjust the root to the target project)
   find <project-root> -name "*.component.ts" -o -name "*.ts" -path "*components*" | grep -v spec | head -50
   ```
   Note: Angular 20+ style guide drops the `.component` suffix (`user-card.ts`). Check which naming the project actually uses.
2. Read each reference component's `.ts`, template, style file, and **its spec**.
3. Record the conventions in a short checklist (keep it in your head or a scratch note, don't write it to the repo):

**Component conventions**
- File naming & suffix: `user-card.component.ts` vs `user-card.ts`; class `UserCardComponent` vs `UserCard`
- Folder layout: own folder per component? `index.ts` barrel? sub-folders (`models/`, `services/`)?
- Standalone vs NgModule (if NgModule: which module declares siblings → you must register there too)
- Template/styles: separate files vs inline; style language (`.less`/`.scss`/`.css`/none)
- Inputs/outputs: `input()`/`output()`/`model()` signals vs `@Input()`/`@Output()` decorators; `input.required`?
- DI: `inject()` vs constructor injection
- State: `signal`/`computed`/`effect` vs plain fields/RxJS; `takeUntilDestroyed` vs `ngOnDestroy` subjects
- Template syntax: `@if/@for/@switch` vs `*ngIf/*ngFor`; `track` expression style
- `changeDetection: OnPush`? `host: {}` vs `@HostBinding`? `encapsulation`?
- Selector prefix and format; `ViewEncapsulation`; access modifiers (`protected` for template members?); member ordering
- Imports style: path aliases (`@app/...`, `@shared/...`) vs relative; barrel exports to update (`public-api.ts`, `index.ts`)

**Test conventions**
- Framework: Jasmine (`jasmine.createSpy`, `spyOn`) vs Jest (`jest.fn`) vs Vitest (`vi.fn`) — **use exactly what the siblings use**
- Helpers: plain `TestBed`, Spectator, ng-mocks, Testing Library, CDK harnesses, shared test utilities in the repo
- Setup: `waitForAsync`/`async await compileComponents()` / none; `provideZonelessChangeDetection()`, `provideHttpClientTesting()`, etc.
- Setting inputs: `fixture.componentRef.setInput()` vs direct assignment vs host wrapper component
- Structure: `describe` naming, nested `describe`s, `it('should ...')` wording, Given/When/Then comments, `beforeEach` layout
- Querying DOM: `By.css`, `nativeElement.querySelector`, `data-testid`/`data-test` attributes, harnesses
- Mocks: `createSpyObj`, `useValue` stubs, shared mock factories
- Spec location: next to source vs `__tests__`/`test/` folder

If a convention is split (e.g. half decorators, half signals), follow the **newest files** and mention the split in your summary.

If no components exist yet (new project), fall back to the defaults for the installed Angular version (`ng generate component` output) and say so.

## Step 3 — Generate the files

1. Prefer running the Angular CLI first if the project uses it cleanly, so schematic defaults apply:
   ```bash
   npx ng generate component <path>/<name> --project <project> --dry-run
   ```
   Check the dry-run output against the conventions from Step 2. If it differs (naming, style ext, spec style), write the files by hand instead — don't fight the schematic.
2. Write the component following the recorded conventions exactly. Keep it minimal: only the inputs/outputs/logic implied by the user's description — no placeholder features.
3. Write the spec covering, at minimum:
   - Component creates
   - Each input renders/affects output as expected
   - Each output emits on the relevant interaction
   - Any conditional rendering branch and any non-trivial method/computed logic
   - Injected services are mocked the way siblings mock them
4. Register/export where siblings are registered: NgModule `declarations`/`imports`, barrel `index.ts`, `public-api.ts`, routing — only if the references show it's done.

## Step 4 — Verify

1. Run only the new spec, using the project's test command (detect from `package.json` scripts / `angular.json`):
   - Karma: `npx ng test <project> --watch=false --include=<path-to-spec>`
   - Jest: `npx jest <path-to-spec>`
   - Vitest: `npx vitest run <path-to-spec>`
2. Run lint and prettier on new sub-agents.
3. Fix failures and re-run. Do not weaken or delete assertions to make tests pass — if a test reveals a real bug, fix the component.

## Step 5 — Report

Reply briefly with:
- Files created/modified (as `path:line` links)
- Which reference components you mirrored and the key conventions applied (e.g. "standalone, OnPush, signal inputs, Jasmine + setInput")
- Test command run and result (pass/fail counts, or why it couldn't run)
- Any inconsistencies found in the project conventions, or assumptions you made

---

## Rules

- Project rules (CLAUDE.md, lint, rules files) override everything in this skill.
- Never introduce a new dependency, test framework, or helper library to generate a component.
- Never mix test frameworks — if siblings use Jasmine, no `jest.fn`/`vi.fn`, and vice versa.
- Never create spec files in folders the project deliberately leaves untested (check CLAUDE.md / test config `include`/`exclude`).
- Don't modify existing components or tests except to register/export the new one.
