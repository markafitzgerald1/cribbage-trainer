# CLAUDE.md

@AGENTS.md

This file is intentionally a thin wrapper, and agent conventions are tiered.
`AGENTS.md` — imported above, so it is resident in every session — holds the
invariants an agent can violate without knowing it is in that domain, plus an
imperative pointer to each task-shaped procedure. Those procedures live in
`skills/*/SKILL.md` and are read on demand when their stated trigger applies,
so a session pays for the areas it actually touches. Review-time guidance for
Copilot lives in `.github/copilot-instructions.md`.

Add new durable learnings to whichever tier matches the learning's trigger:
`AGENTS.md` for what binds every session, a skill for what a stated trigger
loads on demand. What belongs here instead is the narrow set that is true of
Claude Code alone — its harness, its worktrees, this machine's shell — since
no other harness reads this file and the shared contract should not carry
guidance only one tool can use.

## Claude-specific notes

- State intent and constraints; trust the model to plan. Prefer outcome-based
  instructions ("keep the tree green", "zero duplication") over prescriptive
  step lists, which degrade Fable-class model performance.
- Before non-trivial work, do a quick blind-spot pass: read the touched
  modules and their tests, and list what the issue/prompt leaves unstated
  (hidden constraints usually live in `eslint.config.mjs`, `vite.config.mjs`
  thresholds, and `AGENTS.md`).
- The shell may start on an old Node. Activate the repo version per command:
  `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use; hash -r`
  (`hash -r` is required because zsh caches the old `node` path).
- `.husky/pre-commit` runs `npm run verify:fast`, which is ~20s on a warm
  cache but has run past two minutes on a cold one (jest alone can take
  that long resolving against a worktree's sparse `node_modules`). Keep
  issuing `git commit` with `run_in_background: true`: a fast hook still
  returns in seconds that way, and a slow one is not SIGTERMed at the Bash
  tool's 2-minute timeout — which, because git waits synchronously on the
  hook, kills the commit dead, not merely slow (`git log`/`git status`
  then confirm nothing changed). The Docker gate follows the same rule: run
  it in the background and judge it by exit status plus `git log`, never by
  the task merely finishing (a failed run finishes too, with a nonzero
  exit).
- **A `git commit` running in the background reads the working tree as it
  goes, so do not edit files until it returns.** The hook is
  `npm run verify:fast`, which builds, lints and tests the tree as it finds
  it, not a staged snapshot. A
  `git mv` issued while one was running made that run die with
  `ESLint: ENOENT: no such file or directory, open '.../cribUncertainty.ts'`
  — a file the branch had just renamed. The commit then fails on an error
  that names a path nobody is asking about, which reads as a broken branch
  rather than as a race with your own edit. This is the cost of the rule
  directly above; the two go together. Poll for the commit rather than
  working through it:

  ```bash
  until git log --oneline -1 | grep -q "<subject>"; do sleep 5; done
  ```

  Judge it by `git log`, never by the background task merely finishing: a
  failed hook still exits the shell cleanly, so the task reports success
  while `HEAD` has not moved.

- Working inside a `.claude/worktrees/<name>` checkout changes what several
  tools see, and each difference has already been mistaken for a real failure:
  - `npm test` and `npm run lint:cspell` work here as of #763; both used to
    exit 1 finding nothing, because jest's `/.claude/` ignore pattern and
    cspell's `--gitignore` both excluded the whole worktree. The fixes
    anchor jest's patterns at `<rootDir>` and move cspell's ignores into
    `.cspell.json`'s `ignorePaths` — do not "simplify" either back. cspell's
    file count grows with the repo; compare it against a clean checkout's,
    not a fixed number.
  - A focused jest run still needs `--coverage=false` (global thresholds
    otherwise fail a passing subset) and `--runTestsByPath` (reads the
    trailing args as literal paths):

    ```bash
    npx jest --coverage=false --runTestsByPath <file>
    ```

    If you add an array-valued flag like `--testPathIgnorePatterns`, keep
    `--runTestsByPath` last, or the array swallows the paths and the whole
    suite runs.

  - **A `git commit` from a worktree may run the main checkout's
    `.husky/pre-commit`, or none at all — never assume it ran this branch's.**
    Husky installs a relative `core.hooksPath = .husky/_`, but
    `extensions.worktreeConfig` is on here, so `git worktree add` writes an
    absolute override into each worktree's `config.worktree` that resolves
    to the **main checkout**. Some worktrees here carry that override and
    some do not; `git config --show-origin --get core.hooksPath` shows
    which, and the ones without it have no `.husky/_` and run nothing,
    silently. Editing `.husky/pre-commit` on a worktree branch changes
    nothing about commits there; validate a hook change with
    `sh -e .husky/pre-commit` rather than committing and timing it. After a
    hook change merges, worktrees keep running the old hook until the
    **main** checkout pulls.
  - The worktree starts with a nearly empty `node_modules`. Most tools resolve
    upward to the parent repository's copy, but Vitest browser mode (Storybook
    tests and coverage) fails with "Failed to fetch dynamically imported
    module" until `npm install` is run inside the worktree.
  - **A stale install now breaks more than Vitest, because `vite.config.mjs`
    imports a dependency at config load.** Since #843 it imports
    `@vitejs/plugin-basic-ssl`, so any task that loads that config dies with
    "Cannot find module" on a worktree whose `node_modules` predates the
    merge — including `verify:fast`, and therefore every commit. The symptom
    names a package rather than the worktree, so it reads as a broken branch
    rather than a stale checkout. Reinstall after taking main in, not only
    when a browser-mode test fails. This bit three times on 2026-09-20, twice
    within an hour of #843 merging, and both the type errors and the module
    error it produced looked like real defects in unrelated work.
  - Playwright's non-CI `reuseExistingServer` will reuse a stale `vite preview`
    left on port 4173 by the main checkout, running e2e against an old bundle.
  - **`preview_start` may serve another worktree's branch, and the page looks
    like your own code failing.** A dev server already listening on 5173 is
    reused whatever checkout it was launched from, so a change made here can
    render as absent and read as a bug in the change rather than as the wrong
    build. Verified on #840, where the caption showed its pre-change form
    because the running vite belonged to a worktree on a branch without that
    work. The tell is the listening process's working directory, not the port
    or the URL, both of which look correct. Find the listener, then ask which
    directory it is running in:

    ```bash
    lsof -i :5173
    lsof -a -d cwd -p <pid>
    ```

    `lsof` predates long-form options and has none, so these letters are the
    only spelling available and the repository's long-flag rule cannot apply:
    `-i` selects internet sockets, `-a` combines the following filters with
    AND rather than OR, `-d cwd` limits output to the working-directory entry,
    and `-p` names the process. The second command's `NAME` column is the
    checkout being served.

    With several worktrees live here this is the normal case rather than the
    unlucky one. Same family as the 4173 trap above, and the same remedy:
    confirm which checkout is serving before believing what the page shows.

  - Docker and CI are unaffected by all of the above: they check out normally.

## Cloud sessions (Claude Code on the web)

When `CLAUDE_CODE_REMOTE` is `true`, this is a cloud session: a fresh
container, not this machine. Read `skills/cloud-sessions/SKILL.md` before any
other work, including committing, using `gh`, or reading CI logs.
