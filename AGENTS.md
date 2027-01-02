# AGENTS.md

## Project overview

- Two-player cribbage discard and play trainer built with Vite + React + TypeScript.
- **Architectural Constraint:** The scoring engine must rely exclusively on
  objective simulation, enumeration, or probability. AI agents are explicitly
  forbidden from introducing or using hard-coded heuristics, expert "rules of
  thumb", or subjective weighting in scoring algorithms. All expected values
  must be mathematically derived.
- Primary branch: `main`; active work often happens on feature branches.
- **Deriving a number is not enough; its inputs have to be derived too.** The
  constraint above reads as a rule about the scoring engine, and PR #797
  followed it to the letter while still violating it: a cut panel counted a
  crib by exact enumeration over concrete cards, two of which were chosen by
  hashing the dealt six, because no derivation for the opponent's discard
  exists here. Exact arithmetic over an invented input is an invented result.
  It was also silently inconsistent with the app's own figures —
  `expectedCribPointsTable.json` is generated against an opponent whose
  discard policy is trained by iterative best response, while the hash picks
  one concrete pair for a given deal with probability one — a single
  deterministic sample drawn from a uniform opponent model, not an
  expectation over one. So the panel set a lone pseudo-sample of the wrong
  opponent beside a converged average of the right one and invited the reader
  to compare them. Note the wording matters and has been got wrong three
  times on this same subject: "uniform random draw", then "spreads evenly",
  then "amounts to a uniform draw" all smuggled a distribution into what is
  one fixed card pair per hand. Before displaying any **scoring or
  expected-value** figure, name every input it consumes and say where each
  comes from: simulation, enumeration, probability, or **observed state** —
  a direct observation of the user or the world, such as what the user
  actually did, what the clock actually reads, or what a device actually
  reported. That fourth source is legitimate and common: an attempt count, a
  drill streak, a decision date, and the number of cards currently selected
  are all observations rather than derivations, and nothing here prohibits
  them. **Storage is transport, not provenance.** A value does not become
  observed by having been written down and read back; it keeps whatever
  provenance it had when it was created, and an invented one stays invented
  however many times it round-trips through `localStorage` or a JSON
  artifact. Persisting a figure is exactly how an illegitimate input would
  launder itself into a later feature that never saw where it came from.
  The rule bites on the other kind of input entirely — a
  value that is neither derived nor observed, but invented to stand in for
  one that was unavailable. A card nobody dealt, nobody observed, and no
  table models is not an input you have. Making the choice deterministic
  does not fix this; it only hides that a choice was made.
- **Product direction:** the roadmap is gated on two things the app has not
  yet earned from its own author: stickiness and trust. It does get played from
  time to time, but not often enough to call it sticky, and many of its
  recommendations still get double-checked rather than acted on — the math is
  trusted, the recommendations only somewhat trusted as advice so far. The
  objective is voluntary play several times a week even when not testing a
  change, and acting on what the app says without re-deriving it. Finding,
  retaining, and monetizing users is deliberately deferred until that holds. The
  loop being closed is: play a game, make authentic decisions, identify the
  decisions that cost the most expected value, understand them, practice the
  weaknesses, play again. So any proposed work faces two questions: **does this
  make playing, learning, diagnosing mistakes, or measuring improvement
  meaningfully better?** and **does it close the trust gap — is a recommendation
  legible enough to act on without checking it?** Work that answers neither
  ranks below work that answers either. Be suspicious in particular of technical
  work that deepens the simulator without improving that loop: implementation
  scalability is treated as mostly solved by tests, guardrails, and agents.

## Agent Skills & Tools

- This file is the shared contract for every harness used here: Codex and
  Antigravity read `AGENTS.md` directly, Claude Code reaches it through
  `CLAUDE.md`'s `@AGENTS.md` import, and GitHub Copilot reads it on both the
  cloud coding agent and in VS Code. Keep the content harness-neutral;
  anything true of only one tool belongs in that tool's own file
  (`CLAUDE.md`, `.github/copilot-instructions.md`).
- VS Code only applies `AGENTS.md` when the `chat.useAgentsMdFile` setting is
  enabled — it is off by default and `.vscode/` is git-ignored here, so it has
  to be turned on per machine. Without it, VS Code Copilot sees only
  `.github/copilot-instructions.md`.
- The skill files live in `skills/`, and every harness's native discovery
  path — `.claude/skills`, `.github/skills`, `.agents/skills`, and
  `.codex/skills` — is a symlink to that one directory. Do not "resolve" the
  apparent duplication by deleting symlinks or moving the real files into a
  dot-directory: each symlink is what makes a harness list the skill
  natively, and the real files stay outside a dot-directory so the lint
  globs keep covering them (see the next bullet). `.gitignore` excludes
  `/.claude/*` but re-includes `!/.claude/skills` for exactly this reason.
  All four are confirmed working on hardware: Claude Code, Copilot (CLI,
  desktop, and VS Code), Antigravity (app and IDE), and Codex (CLI and
  desktop) each list the repo's skills through their symlink, so every
  harness in use follows one.
- A skill's `SKILL.md` frontmatter `name` must equal its directory name.
  At least two harnesses — Copilot in VS Code and the Antigravity IDE, both
  checked 2026-09-08 — show the directory name and the frontmatter `name`
  together, so a skill whose two names differ reads as an outright
  contradiction in the UI rather than as two tools disagreeing about which
  one to show. Which name a harness prefers when it shows only one cannot be
  established from inside this repository: `test:skill-paths` keeps `name`
  and the directory identical for every skill, so no observation here can
  tell the two apart. `testing-storybook` declared
  `storybook-interaction-testing` and shipped exactly that contradiction.
  `npm run test:skill-paths` now asserts they match.
- `npm run test:skill-paths` guards that layout: each vendor path must be a
  relative symlink resolving to `skills/`, `skills/` itself must hold the
  real files, and every skill directory must contain a `SKILL.md`. Like
  `test:pages-content-merge` it runs as its own CI step rather than inside
  the Docker gate, because the Dockerfile's `COPY` allowlist deliberately
  excludes these dot-paths — so `npm run docker:build-and-test-all` alone
  will not catch a broken symlink. Those symlinks sit at `skills/` as a
  whole, so **adding a skill adds no symlink**: a new directory's only new
  surface is its `SKILL.md` and the frontmatter `name` matching it, and the
  Dockerfile's whole-context `COPY . .` before lint already delivers
  `skills/`, so it needs no copy-surface change either.
- This file keeps only what an agent can violate _without knowing it is in
  that domain_ — build-wide invariants, contribution rules, and the shape of
  the project. Guidance whose trigger is self-evident from the task lives in
  `skills/` and is loaded on demand, so a session pays for the areas it
  actually touches. Put a new durable learning wherever its trigger is: in a
  skill when the task announces itself (dependency work, e2e, telemetry,
  Pages), here when it does not. Decide that per **bullet**, not per
  section: a task-shaped section still carries rules that bind every PR, and
  extracting it wholesale buries them behind a trigger the agent who needs
  them never hits. The Dockerfile copy-surface rule (it fires for any new
  root-level config, not just dependency work) and the push-timing rules
  below (they fire for any PR, not just Pages work) were both extracted that
  way and had to come back.
- Read the file named below when its trigger applies rather than waiting for
  a skill listing to surface it. Symlink-following is not guaranteed in
  every harness, so these pointers are the floor that works everywhere —
  they load the same file the native path would. Read the skill **before**
  starting the work, not after a gate fails.
  - Before validating a build or chasing CI compliance, read
    `skills/make-it-green/SKILL.md`.
  - Before adding or changing Storybook stories or interaction coverage, read
    `skills/testing-storybook/SKILL.md`.
  - Before bumping dependencies, taking a major upgrade, fixing an
    `npm run lint:audit` advisory, or adding or changing a `uses:` pin in a
    workflow or composite action, read
    `skills/dependency-maintenance/SKILL.md`.
  - Before writing or debugging a Playwright spec, regenerating screenshot
    baselines, or diagnosing a rendered-layout bug in the browser, read
    `skills/testing-e2e/SKILL.md`.
  - Before editing responsive CSS or a media query, changing the card
    grid, the discard/analysis results table, a control row, a modal, or
    a `.dynamic-ui` grid cell, or designing or debugging a control's
    selected, hover, disabled, or focus state, read
    `skills/ui-layout-and-interaction/SKILL.md`.
  - Before starting work on an issue, or when you triage or draft one,
    read `skills/working-an-issue/SKILL.md`.
  - Before touching analytics consent, `gtag`, or trainer telemetry, read
    `skills/analytics-telemetry/SKILL.md`.
  - Before shipping a user-facing feature whose usage you would want to know
    about, read `skills/analytics-telemetry/SKILL.md`, even when no analytics
    code is in scope.
  - Before changing the Pages workflows, the PR preview deploy, the
    `pages-content` branch, or `scripts/pagesContentMerge.mjs`, read
    `skills/pages-preview/SKILL.md`.
- A task that touches another of this author's repositories (for example
  `simulate-cribbage-games`, which generates the vendored tables below) must
  begin by reading **that** repository's `AGENTS.md`, and its `skills/` if it
  has them. Only this repository's contract is auto-loaded, so a sibling's
  tooling is invisible until read — and it usually already contains the thing
  you were about to build. A dependency-bump validation harness was written
  from scratch in `simulate-cribbage-games` before its own
  `scratch/verify_upgrade.py`, documented in its AGENTS.md, turned up doing
  the same job better.
- Keep authored guidance out of dot-directories. The lint gauntlet's globs
  (`cspell '**'`, `markdownlint .`, `prettier --check .`) silently skip them:
  a `SKILL.md` with two misspellings is flagged under `skills/` and passes
  unnoticed under `.agents/skills/`. Relocating docs to a tool-native dot
  path therefore costs spell and Markdown coverage unless those globs are
  widened in the same change.

## Setup

- Node: use version specified in `.nvmrc` (install via `nvm install` if available).
- Install deps: `npm install`.
- Run that install on the pinned Node. An older npm rewrites
  `package-lock.json` as a side effect of installing — npm 10 strips the
  `libc` fields npm 11 wrote, 75 lines of them, with no warning and no
  prompting from the task at hand. Check `git status` after installing and
  restore the file unless the lockfile change is the point of the work.

## Core commands

- Dev server: `npm start` (opens <http://localhost:5173>).
- Dev server reachable from a phone: `npm run start:https`, which listens on
  the LAN over TLS. Plain `http` to a LAN address white-screens the app,
  because `crypto.randomUUID` is secure-context only — so `npm start --host`
  is not the shortcut it looks like. Costs one self-signed certificate warning
  per device; README, "Reach the dev server from a phone", has the steps, and
  `skills/analytics-telemetry/SKILL.md` has why the call site has no fallback.
- Build: `npm run build`.
- Prod preview server: `npm run build` then
  `npm run start:production-preview` (opens <http://localhost:4173>).
- Storybook: `npm run storybook`; static build `npm run storybook:build`; serve
  static `npm run storybook:serve`.

## Tests and quality

- Full suite (lint + unit + e2e via Docker): `npm run docker:build-and-test-all`
  (preferred before merge).
- Unit/logic tests: `npm test` (uses Jest/Vitest as configured).
- Playwright e2e report viewer: `npx --no-install playwright show-report`.
- Lint: `npm run lint` (if present) or rely on the Docker test-all command above.
- Storybook coverage: run `npm run storybook:test:coverage`, then update the
  Vite `test.coverage.thresholds` block to sit a little **under** the totals
  **Docker** reports — not at them, and not at the local run's.
  **Under, because pinning the exact total fails**, and this bullet used to
  say to pin it while its own closing line warned that a rerun will not
  match exactly; the two halves contradicted each other and #814 hit the
  contradiction. Two Docker runs there, on code differing only by a
  documentation edit, reported branches at 81.81 and then 81.75, so a
  threshold pinned to the first turned the second red on nothing at all.
  **Statements, functions and lines were identical across those two runs,
  which is not the same as the jitter being a property of branches** — an
  earlier revision of this bullet drew that conclusion and #849 falsified it.
  Two runs there whose `src/` trees were byte-identical (only a workflow file
  and a Node script differed, neither instrumented) reported 91.26 / 81.36 /
  92.96 / 91.08 and then 91.19 / 81.36 / 92.84 / 91.02, functions moving 0.12
  and branches alone holding still. Give every metric the margin, and take it
  from the lowest of the runs you have rather than the latest. A quarter
  point of margin absorbs it, and the trade is explicit rather than free: a
  regression smaller than the margin now passes, so roughly a quarter point
  of branch coverage and a fifth of a point of function coverage can be lost
  without the gate noticing. That is the price of not failing builds on
  noise, and it is the reason to keep the margin at the measured variance
  rather than rounding it up for comfort. The two disagree by a
  branch or so, and a threshold set from the local number can fail the build
  during `storybook:test:coverage` — a _build_ step, before any test runs —
  which reads as an unrelated breakage. **Which way they differ is not
  fixed**, so do not reason from the gap's direction: on #814 Docker read
  **higher** than local, 92.03 against 91.91 on functions, where this bullet
  previously said Docker reads lower and implied a local-pinned threshold
  always fails. Pin from Docker because the two differ at all, not because
  one is reliably the smaller.
  **Not an arm64/amd64 split**, despite an earlier version of this bullet
  claiming one: `docker build --platform linux/amd64` (QEMU-emulated on an
  Apple Silicon host) reproduced the plain local number exactly, on the
  identical commit, while the ordinary arm64-native Docker build reported a
  branch lower — and both the amd64 and arm64 variants of the Playwright
  base image ship the identical Node build — checked directly by running
  `node --version` in each, via
  `docker run --platform linux/<arch> mcr.microsoft.com/playwright:<tag>`.
  Architecture cannot be the variable when both architectures agree with
  each other and disagree with the one thing that changed: whether Node ran
  inside this Dockerfile's container at all. The container's Node (baked
  into the base image, not `nvm`-selected from `.nvmrc`) was one patch
  behind the locally installed one when this was checked. Retune from
  whatever your own Docker build reports; do not assume a rerun will match
  a previous one exactly, and do not extrapolate a cause from a single
  comparison the way this bullet originally did.
- For focused Jest/debug runs, pass `--coverage=false` when you only need
  targeted test signal; global coverage thresholds can make otherwise passing
  `--runTestsByPath` suites exit nonzero.
- **Bumping `discardTally.ts`'s `CURRENT_VERSION` breaks assertions in three
  specs, and the number is spelled three different ways.** Going 5 to 6 for
  #824 needed: the plain `expect(tally.version).toBe(…)` and the test title
  naming the version in `discardTallyRecovery.test.ts`, a **JSON substring**
  `'"version":5'` in the same file, a whole stored-tally literal in
  `strayDrillRecords.test.ts`, and every "a newer version" fixture, which is
  written as the current version plus one and silently stops being newer
  otherwise. Grep for the old number as a bare integer, as `version: N`, and
  as `"version":N` before assuming you have them all — and do not
  search-and-replace the integer, since `expect(…).toBe(5)` also appears as a
  mean points loss two files away.
- **A build that reshapes a stored tally field must bump `CURRENT_VERSION`;
  one that only adds an independent field need not** (Mark, 2026-10-21, on
  #931). The reader and writer carry additive fields through an older
  build's write (#929), but an older reader cannot know what a reshaped
  field means, so it drops the row or resets the counter. Only the version
  bump protects that data. An added field counts as independent only if its
  meaning does not depend on an existing field's old shape; otherwise it is
  a reshape. Carry-through is tested for the cases `discardTallyLaterBuild`
  covers, so a new kind of addition needs a test there. A version bump
  cannot help one case, so the code covers it: equal-hash table identities
  with different metadata keep distinct pool entries in
  `encodeTableIdentities`.
- If `npm run docker:build-and-test-all` is interrupted after build, lint, and
  Storybook coverage have passed, rerun `npm run docker:run-e2e-only` against
  the built image to verify the Playwright tail before reporting final status.
- **A negative assertion needs the state it denies to have been reachable at
  that exact moment, or it passes against code that does nothing.**
  `TrainerPracticeDrill`'s "withholds the analysis until the drill choice is
  committed" sampled `queryByRole("table")` while the drill board still had
  no discard selected, so `discardIsComplete` alone kept the table away and
  the test passed unchanged against a `Trainer` with the whole withholding
  clause deleted. The load-bearing window is after the two cards are picked
  and before the commit. The same shape has a second edge here: a lazily
  loaded analysis that has not resolved yet is also trivially absent, so
  wait for it to be on screen first — the Jest counterpart of the rule
  `skills/testing-e2e/SKILL.md` states for Playwright. Give that wait an
  explicit timeout: Testing Library's `findBy*` defaults to one second and
  `testTimeout` does not govern it, so a wait added to survive contention
  fails at one second under exactly the contention it was added for.
- **A test must be able to fail for the bug it names.** For a bug fix, write the
  failing test first and show it failing against the unfixed code. For logic
  where a wrong answer ships silently (statistics, history, telemetry, consent,
  CI gates), the PR also names the mutation each new test catches, and the
  author shows the test failing against that mutation. A test never
  re-implements the logic it tests: it would then agree with a wrong
  implementation. Coverage cannot tell these apart, because a vacuous test
  executes the same lines as a good one.
- **A Jest test of a cross-tab `localStorage` race proves nothing about a
  browser.** jsdom shares one store in memory, so another tab's write shows up
  between any two storage calls. Chromium, Firefox and WebKit show it only in a
  later task: a page looping synchronously for 3 seconds never saw a write
  another page made 0.8 seconds in. PR #960's compare-and-retry for #903 passed
  eleven deterministic Jest race tests, yet a re-read inside one synchronous
  write can never differ from the first read, so the retry never runs in a
  browser. It was closed unmerged; #903 has the experiment. Check a
  concurrency fix in real engines before trusting a jsdom test of it.
- **A `localStorage` read that throws is not an empty store.** No writer may
  write after it (#1188), while absent or malformed data may be replaced.
  Keep the read outside the parse's `try`, as `readStoredArray` does. Do not
  queue writes to replay later without weighing it: the attempt for #1188
  kept finding new ways to count, restore or delete data wrongly.
- Never judge a validation run by piping through `| tail` or `| grep`: the
  pipe masks the command's exit code and a "61 passed" line can sit directly
  below a failed-tests list. Redirect to a log file, echo `$?`, and read the
  full summary (or use the shell's pipe-status array).
- A Docker build failing with `ENOSPC: no space left on device` (often
  surfacing mid-way, e.g. during `storybook:test:coverage`) usually means
  Docker Desktop's build cache has grown unbounded across many local rebuilds,
  not that the host disk is full. Check `docker system df`; if `Build Cache`
  reclaimable is many GB, `docker builder prune -af` (safe: only removes
  unused build layers, not tagged images or anything from other projects)
  typically frees tens of GB and lets the build proceed.

## Expected crib points table (vendored)

- `src/game/expectedCribPointsTable.json` is **not authored here**. It is a lean
  artifact generated by the sibling `simulate-cribbage-games` repo and published
  to its rolling `expected-crib-points` GitHub release.
- Refresh it with `npm run table:update`; never hand-edit or regenerate it in
  this repo.
- **A vendored table generated by unpublished code is not accepted** (Mark,
  2026-10-15). Neither crib nor play means — nor their paired uncertainty
  sidecars below — is accepted until the generating code is published (reviewed
  and merged in the generating repository) and the table can be regenerated by
  a documented technique that does not depend on the owner's personal machine
  (for example the simulator repository's release workflow on GitHub Actions);
  means must never be imported from local-only or unpublished code.
- After refreshing, regenerate Jest snapshots (`npx jest -u`) and, if displayed
  values changed, the Playwright screenshots
  (`npm run docker:update-screenshots`), then review the diff.

## Expected play points table (vendored)

- `src/game/expectedPlayPointsTable.json` is generated by the sibling
  `simulate-cribbage-games` repository and published to its rolling
  `expected-play-points` release.
- Refresh both tables with `npm run table:update`, or use
  `npm run table:update:play` for only the pegging artifact.
- The browser may look up and combine the shipped means. It must not perform
  pegging Monte Carlo, game-tree search, or policy improvement, except that
  Monte Carlo or search may run in one of two tiers (Mark, 2026-11-28):
  - A very small, battery-friendly amount that causes no lag even on a cheap
    phone, possibly always on.
  - An opt-in small-to-medium or larger amount that is still fairly
    battery-friendly and unlikely to lag the device.
- Allowing those tiers approves no implementation (#1004). Before either
  ships, Mark approves a design stating the measured work per hand for each
  seat, the time on a low-end phone, the use of a worker thread, and the
  battery cut-off. Figures computed this way still follow the derived-inputs
  rule under Project overview.
- The expanded row says the pegging figures assume both players peg
  near-optimally. `vendoredTables.test.mjs` ties that line to how the sidecar
  says the table was measured and to the certified policy's manifest digest, so
  a refresh with another measurement or policy fails until the wording is
  reviewed with that policy's own certificate.
- **A refresh can change what a fixture means, not only its numbers.** In #908
  a discard that tests used as a small mistake became the best one, so the test
  had nothing left to check. For each failing expectation, first ask whether
  the hand still shows the case it was chosen for, then update the number or
  replace the hand.
- Add a row to the README's table history with each new table, and refresh its
  Evidence section from the table's own release notes. The "points a hand"
  closeness figure is not in those notes: it is `exposure` in the simulator
  solve's last `certificate-*.json`, for the policy the table was measured
  with.
- `vendoredLines.test.mjs` mutates the lines file's first pone and dealer
  rows as literal text, so a play table refresh has to update those literals.
- Shared expected-points table loaders use `null` to represent absence. Do not
  use truthiness checks for cached or injected tables, because generic loader
  callers may validly load falsy values such as `0`, `""`, or `false`.

## Expected-points uncertainty sidecars (vendored)

- `src/game/expectedCribPointsUncertainty.json` and
  `src/game/expectedPlayPointsUncertainty.json` are generated by the sibling
  `simulate-cribbage-games` repository and published to the **same** rolling
  releases as the means they describe. Their contract is that repository's
  `docs/uncertainty-sidecars.md`; read it before changing anything that
  consumes either file.
- `npm run table:update:crib` and `npm run table:update:play` each refresh
  one means-and-sidecar pair, and `npm run table:update` refreshes both.
  Never hand-edit any of the four files.
- **Each means file and its sidecar are a matched pair.** The sidecar carries
  `means_sha256`, naming the exact means bytes it was exported against, and
  the contract forbids combining a new means file with an old sidecar. The
  updater refuses to write either file when the digests disagree, and
  `npm run test:vendored-tables` re-checks both vendored pairs on every
  commit and in CI. That guard is load-bearing rather than defensive: a
  mismatched pair still parses and still renders, so nothing else in the
  build can notice it. For the same reason a means file is written from the
  **exact downloaded bytes**, never a newline-normalized copy — the digest
  checked has to be the digest of what is written.
- Both are stored minified on one line, like both means tables, rather than
  as the published pretty-printed form. The updater re-serializes through
  `stringifyArtifactJson`, which keeps each number's published token, because
  a plain `JSON.stringify(JSON.parse(body))` round trip changes integers beyond
  binary64 precision; so the reformatting changes no value — and the published
  forms are 45,607 and 16,425 lines, which the pull request size gate counts in
  full.
- **A missing or rejected sidecar is an unavailable capability, never a
  measured zero**, and a measured standard error of exactly 0 is a real
  value. Guard both with explicit `!== null` checks rather than truthiness,
  the same rule the means loaders already carry.
- Each loads only after the first recommendation is on screen, as its own
  build chunk — 1.2 MB raw for crib and 0.3 MB for play, against the 2.5 MB
  of means the first recommendation already needs — and nothing either
  carries changes which discard is recommended. Since #774 they do decide
  whether a chosen discard's positive loss is flagged or treated as
  simulation noise, so a sub-optimal verdict waits until both have loaded
  or failed; an optimal verdict cannot change and shows at once.
- **One schema describes both documents, so one reader reads both.**
  `src/game/uncertaintySidecar.ts` holds the parser and
  `src/game/uncertaintyLoader.ts` the deferred loader; `cribUncertainty.ts`
  and `playUncertainty.ts` carry only what version 1 pins per table — the
  `table` and `n_semantics` values, the four canonical vocabulary lists,
  which of those an identity spells, the weight fields, and the
  record-support predicate. Do not answer a third table, or a schema
  revision, by copying a reader: jscpd at 0% rejects it and the duplication
  would be real.
- **The two documents differ in ways that make a crib-shaped reader reject a
  legal play sidecar.** Play's `ranks` is published **empty** and its
  identity is three parts (`key/role/delta`) where crib's is four
  (`key/role/rank/slot`); its `n_semantics` is `simulation_count` rather than
  `sum_weights` (crib's version 1; its version 2 uses
  `independent-vector-rows-per-active-stream`); and it carries no `sum_w2`,
  so crib's weighted-variance denominator has nothing to read and no rule
  stands in for it. Crib's shipped version 2 document carries no `sum_w2`
  either; only a version 1 crib document reaches that denominator. A reader
  that requires every declared list to be non-empty refuses the play document the
  contract specifies. Compare each list against the canonical one instead:
  an empty canonical list then **requires** an empty declared list, which is
  strictly stronger than a non-empty check and still rejects crib's empty
  lists.
- **Derive a canonical key list from the contract, never from the vendored
  means table.** The play sidecar's 1,820 keys are in rank order
  (`A_A_A_A, A_A_A_2, …`) and the vendored `expectedPlayPointsTable.json`
  holds the same 1,820 keys in a different order (`2_2_2_2, 2_2_2_3, …`).
  Identical as sets, different as sequences, so a derivation taken from the
  table rejects every published sidecar. Derive over `A23456789TJQK` and tie
  the two together as **sorted sets** — `playUncertainty.test.ts` does it in
  the browser reader and `vendoredTables.test.mjs` does it across both
  on-disk artifacts, which is a tie the runtime reader cannot make because
  Vite hands it one parsed document rather than both files.
- **Crib's figure is a bound; play's is not, and the wording must not be
  shared.** The crib average is a weighted mean over starter ranks, so
  `sum(coefficient * se)` is a dependence bound within the reported
  marginal-error model — not a calibrated interval, and not a mistake
  threshold. E(ΔP) for a kept hand is a **single** published
  `key/role/delta` record, so its standard error is that record's outright:
  nothing is combined, so nothing is bounded. The one threshold built on
  them is #774's, and it exists because Mark decided on 2026-09-20 and again
  on 2026-09-25 to ship a conservative first version (per-identity crib
  bound and play standard error, combined, times the one-sided 95% normal
  quantile) rather than wait. It must stay labelled approximate, with no
  coverage claim, because the best of fifteen noisy estimates is selected;
  the calibrated per-comparison threshold replacing it is #853, gated on
  `simulate-cribbage-games#135`. Do not grow any other display into a
  threshold.
- **Validate exactly what your display claims, and no more.** #849 declined
  to check `cross_bucket_covariance`, `policy_uncertainty` and
  `calibrated_comparison_uncertainty` on the reasoning that validating fields
  nothing consumes buys no safety and costs coverage. That reasoning held
  while the display quoted none of them. The pegging figure's copy says it
  leaves out uncertainty in the pegging strategy (the policy), so play now
  requires the two provenance items that make that a statement about the
  document — `joint_policy_converged`
  and `policy_fingerprint` — and requires `policy_uncertainty` to be
  published as the `null` the contract names. Crib quotes neither provenance
  item and checks neither, but both of its readers (version 1 and version 2)
  require `policy_uncertainty` to be `null`, because its copy says the same
  thing. The rule that generalizes is the pairing: a caveat the UI asserts has
  to be a caveat the document substantiates, or it is the app's word dressed as
  data.
- **Check the type of such a field, never its value.** `joint_policy_converged`
  is `false` on every document published so far, so a truthiness test rejects
  exactly the sidecars the reader exists to read — and a converged joint
  policy would publish `true` inside version 1, which is an upstream
  improvement rather than a malformation. Refusing it would deny every
  pegging figure over a better simulation. The displayed copy makes no
  convergence claim, which is what makes type-only checking sufficient; the
  prose in this file and in `playDeltaStandardError.ts` does describe the
  policy as non-converged, and that is what needs revisiting if `true` ever
  ships.
- **Play's figure omits the policy, and nothing published says by how much.**
  The play sidecar's `provenance` carries `joint_policy_converged: false`,
  while `policy_uncertainty: null` is a **top-level** field beside
  `cross_bucket_covariance` and `calibrated_comparison_uncertainty`. The two
  sit at different levels, so a reader reaching for
  `sidecar.provenance.policy_uncertainty` finds `undefined` and loses the
  qualification silently. Together they say the figure is sampling error
  around a frozen, non-converged policy rather than the total uncertainty of
  E(ΔP). Crib's
  policy is trained by iterative best response, but its shipped version 2
  sidecar is likewise `uncertainty_scope: fixed-policy-sampling` with
  `policy_uncertainty: null`, so its figure also leaves out policy uncertainty.
  The crib copy says so as the pegging copy does (Mark decided that on
  2026-11-07), while keeping the word "bound". Any copy that presents the two
  figures side by side must not imply they are the same quantity: play's is a
  single record's standard error, crib's is a bound combined from several.
- Uncertainty for a figure combined from several buckets must consume exactly
  the buckets that figure consumed. Root and relation records are alternative
  representations of one measurement rather than independent observations, so
  a relation-based mean must never fall back to its rank's root record, and
  the two must not be added. `cribStarterRelationWeight` is exported from
  `expectedCribPoints.ts` so the bound reads the same root-versus-relation
  decision the mean made instead of re-deriving it. Play has no such hazard:
  the delta's own standard error already preserves the own-minus-opponent
  pairing within each simulation, so do **not** reconstruct it by summing the
  two seat-total variances.

## Pegging lines companion (vendored)

- `src/game/expectedPlayPointsLines.json` is generated by the sibling
  `simulate-cribbage-games` repository and published to the **same**
  `expected-play-points` release as the play means; its contract is that
  repository's `docs/pegging-lines.md`. `npm run table:update:play` (and so
  `table:update`) refreshes it with the means and sidecar. Never hand-edit it.
- **It is a third file in the play pair, and the pairing is the means
  bytes.** Its `means_sha256` names the exact client means it was exported
  against. The updater refuses to write _any_ of the play files when that
  digest disagrees, and `npm run test:vendored-tables` re-checks the vendored
  pair on every commit. A whitespace-only change to the means is a different
  pairing, so the means are hashed as downloaded and the lines file is
  written from its exact published bytes. It is published already minified
  onto one line, so unlike the sidecar it is not re-serialized; the updater
  instead refuses a copy that is not one line, since the size gate counts
  lines.
- `src/game/pegLines.ts` is the strict reader, mirroring `decode_lines`. Any
  rejection is `null`, an unavailable capability and never a measured zero;
  thin cells (`n < 2`) carry null mean and standard error by contract, so test
  with `!== null`. Its canonical key order is derived from the contract
  (`CANONICAL_PLAY_HAND_KEYS`), never from the means table, for the reason the
  sidecar section gives. `joint_policy_converged` is checked for type only.
- **The updater runs this reader on Vite's own decoding, and checks the tokens
  neither can see.** Vite hands the reader a parsed object, and parsing
  rounds: `-1e-400` reads as `-0` and `13000.0000000000001` as `13000`. So the
  updater first refuses a token whose decimal is not the shortest spelling of
  its parsed double, or, for an integer token, not that double's exact integer
  (`assertExactNumbers` in `scripts/artifactJson.mjs`). It then imports the
  published bytes as JSON and `pegLines.ts` itself, both through Vite's
  `runnerImport`, so it refuses what that reader refuses and there is no
  second copy of the contract to drift. The app decodes the file with
  `response.json()`, so the Vite import is an extra compatibility check, not
  the app's own path. Vite's JSON parser is not Node's and can differ by
  version: it refused a lone surrogate escape until Vite 8.4. Last, counts,
  ranks and the seed must be JSON integer lexemes, as `decode_lines` requires
  (it accepts `3.0` for precision, so the updater does too). Negative zero is
  the one rounding the reader can see; the contract publishes rounded mean
  zeros positive, so it rejects a `-0` mean but keeps a `-0` standard error,
  which the producer can emit. Because of `runnerImport`, the table tests need
  `npm clean-install`, so CI runs them in their own `vendored-tables` job.
- **A validator must not coerce or normalize what it validates.** Review
  found `String(value)` before a digest regex (a one-element array holding a
  digest passes) and `trimEnd()` before a one-line check (blank trailing lines
  pass and are then written verbatim). Test `typeof` first, and test the raw
  bytes against an anchored pattern: the lines file allows at most one final
  `\n`, and `\r\n` is rejected because the generator writes `\n`.
- A rolling release can be regenerated with the **means byte-identical** and
  only the sidecar's provenance changed (`generated_at`, `source_full_sha256`,
  generation method). That is a legitimate refresh needing no snapshots, and
  it is why the digest that matters is `means_sha256`, not the sidecar's
  source digest.
- Only the expanded row's "Opening plays" line loads it, and only when first
  opened (`src/game/pegLinesLoader.ts`). It fetches the asset emitted by a
  `?url` import rather than using a dynamic `import()`: browsers cache a
  failed module load for the life of the page, so an import could never retry
  after a dropped connection. `tests-e2e/openingPlays.spec.ts` times the
  request against the toggle's click, so keep the file off every eager path.

## Pegging policy shards

- The bot seat and post-hand review of #910 read the CFR pegging policy as
  one shard per seat and original four-card keep, whose contract is
  `simulate-cribbage-games` `docs/policy-shards.md`. The tracked pin identifies
  the published ZIP and index. The installer stages outside Vite's public
  directory and exposes a complete verified version in one rename. Vite dev
  and local preview can set `Content-Encoding: gzip` for the same bytes that
  a static host serves as a file, so the loader checks the fetched bytes for
  gzip magic before decompressing.
- **A shard is indexed by the solver's own event history, so
  `src/game/pegging.ts` must replay its rules exactly** — not merely score
  cribbage correctly. A seat with no cards left still says go, once per
  turn; a reset follows only both goes or a 31; a last card making 31 does
  not reset. A port that scores every hand right but records one event
  differently finds no row and fails silently. Check a change by enumerating
  every feasible opponent keep for a few real shards and comparing the
  decision histories and menus to the shard's rows, as #910 did for six
  hands (dealer `7_T_J_K` alone has 74,389 rows); unit tests cannot see it.
- **A `supported` row is not evidence once its reader has left the policy.**
  In 16 shards sampled for #910 (316,615 rows), supported rows after an own
  play with a zero count were exact even splits 86% of the time (109,908
  rows), against 39% of the other 52,539. An even split there is the solver's
  untouched default, not advice. So `src/game/policyReview.ts` shows no
  frequency after a play the policy never makes, and takes nothing from a row
  that is not `supported`. A version 2 file's costs still hold after such a
  play, because they assume the player's best plays from there, not the
  policy's.
- **The parser reads two shard versions, and the magic alone tells them
  apart.** `CPS1` has no costs, so `PolicyRow.costs` is `null`. Test it with
  `!== null`: 0 is a real cost, of a card level with the best to 0.01 point.
  `CPS2` adds two bytes per card, exact hundredths of a point with no cap, and
  a cost that breaks its contract rejects the whole file. An unpublished draft
  stored one byte; the reader refuses it by length and the installer by the
  index's `no_value`. The installer accepts both index schemas. The pin names
  version 2 files, so version 1 support can go in a change of its own; several
  unit and e2e fixtures still use it.
- `eslint-plugin-spellcheck` splits identifiers at digits, so `Uint8Array`
  is checked as `uint` and `array`; the skip word is `uint`. jsdom has no
  `TextEncoder`, so a module that builds bytes at load time breaks every
  Jest suite importing it.

## Interaction design and visual-state debugging

Control naming, native form semantics, hiding a control that must stay
focusable, chart SVG roles and hit testing, locking a control with
`disabled`, and the practice drill's history and storage-staleness rules
moved to `skills/ui-layout-and-interaction/SKILL.md`. These stay because
an agent breaks them without knowing it has entered this domain.

- Keep visible and aria labels mutually non-substring across controls, even
  when only renaming one. Playwright's `getByRole` name match is a
  case-insensitive substring, so a new label that contains another control's
  name breaks locators in specs that were never touched (see
  `skills/testing-e2e/SKILL.md` for the collisions this has already caused).
- **Re-format a number for an accessible label; never interpolate the
  visible string into it.** The paired formatters disagree on exactly one
  input: `formatNetLoss` renders a positive sub-cent loss as `< 0.01` and
  `formatAccessibleNetLoss` renders `less than 0.01`, because screen
  readers announce a bare `<` inconsistently or not at all.
  `roleLossPairLabel` built its spoken reversed-role clause out of the
  visible one and announced "1.40 points lost as dealer, < 0.01 as pone" —
  the glyph sitting beside a figure the same label had already spelled out.
  Only a sub-cent value diverges, so every other fixture passes and the
  leak reaches review unnoticed; pin a formatter pair with a sub-cent case
  rather than trusting a green suite.
- CSS modules scope only class selectors: a bare element selector in any
  `*.module.css` (e.g. `button + button`) compiles to a global rule that
  leaks into every other component. One such rule indented all but the
  first card-grid button, making the Ace of Spades look wider than its
  peers. When one element of a repeated set renders offset or sized unlike
  its siblings, diff `getComputedStyle` margins between siblings first,
  then hunt for element-only rules in unrelated module files and qualify
  them with a component class.

## Responsive layout invariants

The two-mode aspect-ratio contract, the single card design, the rem-floor
traps, `.dynamic-ui` positional-child placement, and the hardware-first
measurement rules moved to `skills/ui-layout-and-interaction/SKILL.md`.
These two stay because they govern what a measurement is evidence for, so
they bind any PR that makes a claim about a phone or ships a guard.

- Desktop engines do not model the mobile viewport, in two independent ways,
  and each has already produced a wrong fix. First, Chrome for Android has a
  toolbar that shows and hides; no desktop engine does, so `100%`, `100svh`,
  and `100dvh` all resolve to the same number in every project CI runs, and
  no headless test can distinguish them. Second, Android Chrome scrolls
  content that overflows the app box while this repo's fixed-height chain
  (`html`, `body`, `#trainer`, `.app` all set `height`) does not on desktop:
  at 839x323 with a 26px root font the consent controls overflow the viewport
  by 72px and `scrollTo` moves nothing on desktop, yet the same overflow
  scrolls into view and stays clickable on a Pixel 9a. Treat any emulated
  measurement of scroll behavior or viewport height as evidence about
  desktop only. Reproduce on hardware before concluding anything about a
  phone, and say in the PR which claims rest on emulation.
- A guard that passes on the branch introducing the regression is guarding
  the wrong invariant. The reverted `100svh` app-box change (#701, PR #702,
  recounted in `skills/ui-layout-and-interaction/SKILL.md`) shipped with a
  new e2e assertion that the app root does not render past the viewport; it
  passed on the broken branch, because `svh` made the box smaller rather
  than larger. When adding a guard alongside a fix, check it fails for the
  bug being fixed, not merely that it fails for some sabotage of the code
  under it.

## URL analysis state (deep linking)

- `src/ui/urlAnalysisState.ts` is the single source of truth for the
  URL-parameter contract (`hand`, `role`, `discard`, `sort`, `analysis-sort`,
  `seed`, `own`). `own` is a random id the app writes for a hand it dealt and
  also stores in `localStorage` (`src/ui/ownHandKey.ts`, one marker for each
  of the newest 20 undecided deals); a reload counts as the player's own
  resumed hand only when the URL's id matches the stored marker naming that
  hand, so a pasted link to the identical hand does not. Retire markers one
  hand at a time: clearing them all strands other tabs' deals. A duplicated
  tab shares the URL and so still counts as the player's own, but the hand is
  charged one skip between the tabs (`src/ui/skippedHandKeys.ts`) and none
  once any tab has decided it. The
  parse functions validate strictly but fail soft (return `null`, never
  throw), and serialization writes normalized card text (rank label + suit
  letter) in deal order — never generated object identity or
  sort-dependent keys.
- URL param values are a public compatibility surface: shared links must keep
  working. Change them only additively and keep parsing backward compatible.
- History semantics in `Trainer`: before changing state, interactions check
  whether the _current_ state is stable (`isStableDiscardState`: zero
  discards or a complete discard). Stable states are preserved with
  `pushState`; transient single-card selections are `replaceState`d away, so
  history only ever holds stable states and Back steps 2 discards → 0 →
  prior hand. Analysis-table sort changes can only happen in a stable
  (complete-discard) state, so each pushes. Each pushed entry stores the
  covered entry's URL in `history.state.previousUrl`; when a transient
  settle converges back onto that URL, `Trainer` calls `history.back()`
  instead of `replaceState` so a mind-change toggle does not leave an
  adjacent duplicate entry that turns Back into a no-op (the abandoned
  transient survives only as a Forward entry). `replaceState` must pass
  `window.history.state` through — not `null` — so `previousUrl` survives
  settling. `replaceState` also normalizes the URL on initial mount, and a
  `popstate` listener re-hydrates full state. Do not replace-away a state
  the user could want to Back to:
  replacing on the first interaction overwrote the only history entry and
  made Back exit the site. The role random draw is skipped only when a valid
  `role` param is present, preserving seeded-workflow behavior.
- `discard` values intentionally repeat cards that are also in `hand`:
  `hand` stays the full six dealt cards so deal order (and deal-order sort)
  survives, `hand` remains valid standalone if `discard` is dropped, and the
  subset check turns any drift between the two params into a rejected
  `discard` instead of a silent error.
- **The injected `generateRandomNumber` is one shared positional stream, and
  several places already draw from it.** Every draw advances it, so a
  consumer changes what a seeded link deals from that point on, and nothing
  fails loudly when it does. Known call sites, as a starting inventory
  rather than a closed list: `Trainer`'s own `useState` initializer, which
  calls `dealHand(generator)` and then `randomCribRole(generator)` on a
  non-deep-linked first render; `useDealHand`, which repeats that pair for
  every later deal; and `usePracticeDrill`'s `drawNext`, which samples the
  mistake queue. So starting an automatic drill really does shift the next
  seeded deal, and that is shipped behavior rather than a latent bug: state
  the exception rather than writing this rule as an absolute, which an
  earlier draft did and which the shipped flow already contradicted.
  **Re-derive that inventory by grep before relying on it** — an earlier
  draft named two of the three and would have sent a seed-contract audit
  past the startup draws entirely.
  The rule for anything **new** is therefore not "never draw" but "do not
  add another consumer without deciding what that does to the seed
  contract". Two ways to avoid it: the telemetry `deal_nonce` takes its own
  source (`crypto.randomUUID`, see `skills/analytics-telemetry/SKILL.md`),
  and **deriving** a value from the six dealt cards avoids the stream while
  also making the value stable per hand. A memoized draw's value depends on
  where the shared stream happens to sit when it draws, and that position is
  not persisted anywhere. On a fully serialized seeded link — `hand`, `role`
  and `seed` all present — `Trainer` short-circuits both startup draws, so a
  reload rebuilds the same generator at position zero and a memoized
  consumer at a fixed call site does come back the same; the earlier claim
  here that F5 is a re-roll button was wrong about exactly the case the seed
  contract is for. What moves the value is the position moving: Back
  navigation, or the first transition from a seed-only URL to a serialized
  hand, where `dealHand(generator)` runs and advances the stream. A pure
  function of the six dealt cards has no position to depend on, so it
  settles the same value across a reload, a shared link, a Back, and a
  practice-drill replay alike. Determinism alone does not make a derived value
  legitimate, though — see the derived-inputs rule under Project overview,
  which is what withdrew PR #797 after its derivation had solved exactly
  this hazard. Guard a new consumer with an e2e test that deals twice under
  one seed with that feature exercised and again without it, and
  negative-check the guard against a build that does consume a draw. Keep
  the practice drill out of that comparison, or it fails on shipped
  behavior instead of on the feature under test.

- The private play entry leaves the URL and history state intact while play
  is showing. Returning removes the flag in place and normalizes the trainer
  URL. A reload must preserve an incoming ownership token and advance a
  seed-only session to deal two after the player sees and leaves deal one.
  Serializing before the trainer opens makes the hidden deal look shared on
  reload and bypasses the initial seeded draws. The play seat, cards and
  starter use their own draws. Mount the trainer on return so its initial
  deal, sort capture, telemetry and tally start together. Test a rejected
  play module request separately from a failed policy shard request. A module
  failure still needs a path back.
- The hand review's trainer link is the one step that adds a history entry
  from play. It pushes null state, which marks a fresh link rather than a
  restored decision, and drops `own`, so the hand is stored as practice. Play
  stays mounted but hidden, because the finished hand lives only in React
  state. A play URL can carry a `hand`, so `Trainer`'s own `popstate` handler
  must ignore one; otherwise Back reports a hand nobody started.

## Lint gauntlet interplay (agent checklist)

- Every lint task is glob-driven, so a file the Docker image never received is
  not an error: it matches nothing and the task still reports success. That is
  how `tests-e2e/` and `playwright.config.ts` went unchecked for the life of
  the gate (#703) while all ten tasks printed green. Never infer coverage from
  a passing run — compare file sets. `npm run lint:cspell -- --verbose`
  prints an `n/total` line per file; the image's total must **match** a
  clean checkout's (built with `git archive HEAD | tar --extract` into a
  temp dir), not any fixed number — it was 208 at #703, 308 at #763, and
  grows with the repo. When scripting that comparison: cspell right-aligns
  the counter (strip leading whitespace, or an `^[0-9]` anchor drops files
  numbered below 100) and `--no-progress` hides the per-file lines
  entirely — both yield a plausible wrong count rather than an error.
- Two spell checkers with **different base dictionaries** run in lint:
  eslint's `spellcheck/spell-checker` (`skipWords` in `eslint.config.mjs`;
  `--max-warnings 0` makes its warnings fail CI) and cspell (`.cspell.json`,
  whose `ignorePaths` — not `.gitignore` — sets its sweep). A new word may
  trip one, both, or neither — run each checker and add the word only where
  it is actually flagged.
  One axis on which they differ is **dialect**, and it is worth knowing
  because nothing in either config hints at it: on #809's branch cspell's
  `en` accepted the British `relabelled` and `relabelling` while eslint's
  dictionary rejected both, so those spellings cleared one gate and failed
  the other. Not every British spelling splits them — the British form of
  `practiced` was rejected by both on that same branch, and cspell rejects
  it here too, which is why this bullet describes it instead of quoting
  it — so run each checker rather than reasoning from the dialect. Prefer
  the American spelling this repository already uses over teaching either
  dictionary a variant.
- **`@typescript-eslint/no-unnecessary-type-assertion` and `tsc` can
  disagree about the same cast**, and the rule is the one that is wrong.
  Under `noUncheckedIndexedAccess`,
  `renamed.get(card.suit) ?? (SUITS.at(n) as Suit)` fails `lint:tsc` without
  the assertion and is reported as unnecessary with it, because the rule
  reads the contextual type of a `??` right operand as one that already
  admits `undefined`. Lift the asserted expression into a named function with
  an explicit return type and both gates pass; a file-scoped disable is
  prohibited here anyway.

  ```ts
  const suitAt = (index: number): Suit => SUITS.at(index) as Suit;
  ```

- **`security/detect-object-injection` fires on a computed member access even
  where the key is provably one of a fixed set.** `contract.vocabulary[field]`
  is rejected with `field` typed as a union derived from an `as const` tuple,
  because the rule reads the syntax rather than the type. The fix is the same
  named-helper idiom this file already prescribes for
  `no-unnecessary-type-assertion` and for indexed access under
  `noUncheckedIndexedAccess`: lift the lookup into a function with an
  explicit return type that reads through `Reflect.get`, which both gates
  accept. A file-scoped disable is prohibited here anyway.

  ```ts
  const canonicalList = (
    contract: UncertaintyContract,
    field: VocabularyField,
  ): readonly string[] =>
    Reflect.get(contract.vocabulary, field) as readonly string[];
  ```

- `jest/no-hooks` forbids `beforeEach`/`afterEach`. Use setup helpers called
  at the top of each test, and `try`/`finally` with `spy.mockRestore()` for
  spies (see `index.test.tsx` for the established idiom).
- Custom `expect*` test helpers must be registered in `eslint.config.mjs`
  under **both** `jest/expect-expect` and `jest/prefer-ending-with-an-expect`
  `assertFunctionNames`, or tests using them fail lint.
- `sort-imports` orders declarations case-sensitively by first imported
  member (uppercase before lowercase) with multi-member imports before
  singles; merging a member into an existing import can force reordering.
- With jscpd at 0% and `minTokens: 22` (roughly two repeated statements),
  near-identical test blocks are the most common trip-up: as soon as a
  setup or assertion pattern of two-plus statements appears twice, extract
  it into a named helper (e.g. a click-and-assert or render-with-props
  function) rather than waiting for the jscpd failure. The vendored-table
  preamble is the one most new analysis specs write by reflex: a local
  `tables` object built by casting the two imported JSON artifacts is a
  clone the moment a second file spells it out. Import
  `expectedCribPointsTable` and `expectedPlayPointsTable` from
  `src/analysis/analysis.test.common.ts`, which exists for this and is
  already excluded from `collectCoverageFrom`.
- jscpd normalizes identifiers and literal values, so two blocks whose only
  differences are variable names or string/number/boolean literals still
  count as clones — enumerated `<Trainer …={…}>` prop lists in two files, or
  two tests differing only in hand strings and expected flags, all trip it.
  Break clones structurally: extract param-builder or scenario helpers,
  derive prop types with `Partial<Pick<…>>` instead of re-declaring members,
  merge near-identical tests into `it.each` (object cases with `$name`
  titles stay within `max-params`), or vary one mid-list expression (e.g. a
  genuinely needed `?? null`) to split the token run.
- `max-lines` caps a file at 520, tests included, so a long-lived spec
  eventually has to split rather than grow. Splitting one means extracting
  its setup and assertion helpers into a `*.test.common.ts` module both
  specs import, because jscpd at 0% rejects re-declaring them; the new
  module must also join `jest.config.json`'s `collectCoverageFrom`
  exclusions, or its helpers count toward the 100% function threshold from
  whichever spec happens not to use them.
- Treat that 520 as frozen: a `max-lines` failure means split the file, never
  raise the cap. It has already ratcheted 343 → 517 → 520, each bump riding
  along inside a feature commit, so the number now equals the largest file in
  the repo exactly and has no slack left. Raising it is invisible in review
  and buys one file's growth at the cost of the only pressure that produces
  the extraction above. The same applies to `max-lines-per-function`
  (266 → 473 → 490).
- Jest enforces 100% branch coverage, so an unreachable defensive branch
  fails the build: `split("=")[0] ?? ""` cannot yield the fallback and cost a
  Docker run to discover, since `npm test -- --coverage=false` hides it.
  Prefer formulations with no dead branch (compute `indexOf` and `substring`
  from the same string) over a nullish fallback that can never fire.
  Two shapes recur and both have a branch-free spelling, found while adding
  the #824 reversed-role comparison:
  - **Locating a row and then guarding against its absence.** `find(...)`
    types as `T | undefined`, so the `undefined` arm has to be written and
    can be unreachable. Take a maximum over a filtered list instead —
    `maxExpectedNetPoints(scored.filter(matches))`, which is
    `Math.max(...[])` and therefore `-Infinity` when nothing matches — and
    the absent case falls out of the arithmetic with no branch to cover.
    `src/analysis/discardQuality.ts` already exports that helper.
  - **Two guards where only one is reachable.** `a === null || b === null`
    is fully covered only if each operand is decisive on its own somewhere.
    In `ScoredPossibleKeepDiscards` the tables can be null while no
    classification exists, but never the reverse, so
    `tables === null || classification === null` covers all three outcomes
    and the same pair written the other way round does not. Order the
    operands so the one that fires alone comes first, rather than adding a
    test for a state the code cannot reach.
- The Dockerfile builds its lint surface and its test/build surface from
  different copies. `COPY . .` immediately before `RUN npm run lint` hands lint
  the entire build context, so no file can be missing from the gate; the
  earlier allowlisted `COPY`s exist only to keep the `npm test` and
  `npm run build` layers cacheable, so a new root-level config those two steps
  need (`babel.config.json`-class, not `.nsprc`-class) still has to join that
  line. Two placement rules keep this working: lint stays the last step, so the
  whole-context copy invalidates nothing but the lint layer, and anything
  `.gitignore` ignores must be listed in `.dockerignore` too, or local-only
  junk lints inside Docker while never reaching CI.
- **A generated directory needs more exclusions than it looks, and the
  count is not the useful part — the inventory is.** The ignore lists are
  `.gitignore`, `.dockerignore`, `.prettierignore`, `.stylelintignore`,
  `.markdownlintignore`, `.cspell.json`'s `ignorePaths`, and
  `eslint.config.mjs`'s `ignores`; **`tsconfig.json`'s `exclude` belongs on
  the same list and is not an ignore file at all.** It currently includes
  `**/*.ts` and `**/*.tsx` while excluding only `dist`, so a generated
  directory holding any TypeScript fails `lint:tsc` — and therefore
  `verify:fast` — no matter how many ignore files name it. Treat the list
  above as a starting inventory to check against the verification commands
  themselves, not as a closed set of seven: two successive drafts of this
  bullet called it exhaustive and it was not either time. Add an entry
  wherever that tool can reach inside the directory. Do not infer the rule
  from the lists already here, which are not exhaustive: `dist/` and
  `storybook-static/` are each absent from lists whose tool never matches
  anything inside them, so a missing entry is not evidence that one is
  unnecessary. Err toward adding, because the costs are lopsided. A
  redundant entry is dead config; a missing one broke `verify:fast`, and
  therefore the pre-commit hook, on one developer's machine — leaving
  `playwright-report/` and `test-results/` unlisted meant running the e2e
  suite locally produced thousands of lint errors out of Playwright's
  bundled third-party JavaScript and CSS. No gate can catch that, because
  the `Dockerfile` excludes both paths from Docker and CI alike.
- `no-bitwise` is on across `src/`, so hashing and mixing arithmetic cannot
  reach for `^`, `>>>` or friends the way the reference implementations all
  do. Stay in modular arithmetic instead: a multiplier and prime modulus
  whose largest intermediate product still fits an exact double needs no
  bit-level step. Reformulating beats a disable, which is prohibited here
  anyway.
- `react/hook-use-state` rejects `const [x] = useState(init)`. For
  initialize-once mutable hook state, seed an eager
  `useRef(create(...))` instead (re-render results are discarded), and keep
  latest-prop reads for timer callbacks in a ref updated by an effect.
- `react-hooks/refs` rejects any read of a ref's `.current` during render,
  even a read-only `.has()`, so the eager-`useRef` idiom above cannot hold a
  value a render must consult. That bites when a child component's effect
  needs something the parent captures: child effects run before a parent's
  in the same commit, so capturing in the parent's effect loses the race.
  #874 captured the sort order in effect when a discard completes, and used
  `useState` with React's "adjust state while rendering" pattern (the same
  idiom `usePracticeDrill.ts` uses), guarded so a render sets it at most once
  per change.
- `no-undefined` is on everywhere, so an optional prop cannot default to the
  `undefined` literal. With `plugin:react/all` also demanding a `defaultProps`
  entry, the working idiom is `prop?: T | null` with `= null` in the
  destructure and `defaultProps: { prop: null }`. Intersecting or `extends`-ing
  a shared props interface confuses the plugin's prop-types detection
  (`default-props-match-prop-types` fires with "no corresponding propTypes");
  keep the members inline and collapse a jscpd clone between two such prop
  lists by naming the field types (`type StartDrillHandler = …`) and ordering
  the two members differently in each file.
- **`defaultProps` and the destructuring default are not two spellings of one
  thing, and which one operates depends on the call site.** React 19's
  `createElement` still merges `Component.defaultProps`; the JSX runtime
  (`jsx`/`jsxs`) ignores it entirely. Checked directly on React 19.3:
  `createElement(C, {})` yields `{ a: 1 }` where `jsx(C, {})` yields `{}`.
  So under JSX the destructuring default is the only default there is, and
  `defaultProps` exists here to satisfy `plugin:react/all` rather than to do
  anything at runtime. The trap is Jest's 100% branch threshold: a component
  whose specs render it through `createElement` never reaches its own
  destructuring defaults, so each one is an uncovered `default-arg` branch
  that no test can reach without changing how the spec renders.
  `ScoredPossibleKeepDiscard.test.tsx` renders that way and
  `ScoredPossibleKeepDiscardExpandedRow.test.tsx` renders with JSX, so the
  same prop written the same way in both files was dead in one and live in
  the other. When a `default-arg` branch will not cover, read the branch map
  rather than adding tests — `coverage-final.json`'s `branchMap` names the
  type and line — and normalize at the use site (`prop ?? null`) instead of
  defaulting twice.
- **jscpd compares `.ts` against `.ts` and `.tsx` against `.tsx`, never
  across.** Duplication between a component and a plain module is therefore
  invisible until something moves: extracting a hook out of a `.tsx`
  component into its own `.ts` file surfaced a clone against
  `useMistakeQueueClassifications.ts` that had been there all along. Read
  that as the detector finding real duplication late rather than as the
  extraction creating it — the fix is the shared module the two should have
  had (`src/ui-react/expectedTables.ts`), not a smaller extraction.
- `react/jsx-handler-names` only checks handler values that are **member
  expressions** (`props.onFoo`, `drill.onFoo`) passed to a JSX `onX` attribute
  — it wants those to start with `handle`. A plain local identifier is not
  checked (`checkLocalVariables` defaults off), so destructure the handler
  into a local, or return it from a hook already named `handleX`, before the
  JSX. Building a plain object literal from `drill.onFoo` fields is fine; only
  JSX attributes are inspected.
- The test/story ESLint override (`files: ["**/*.test.ts*", …]`) turns off
  `react/jsx-no-bind` but **not** `react/jsx-props-no-spreading`. Inline
  arrows in JSX are fine in specs and stories; `{...props}` spreads are not,
  even in a render helper — build the element with explicit attributes.
- Every new `*.module.css` needs a hand-written `*.module.css.d.ts` sidecar
  listing the camelCased class names. There is no generator in
  `vite.config.mjs`; the `declare module "*.css"` fallback in `styles.d.ts`
  types the import as `any`, which `@typescript-eslint/no-unsafe-member-access`
  then rejects on every `classes.x`.
- Storybook coverage (`vite.config.mjs` `test.coverage.thresholds`, ~88%) is a
  gate separate from Jest's 100%. A hook or helper covered only by Jest drags
  the browser-mode aggregate below threshold; the fix is a story that drives
  the feature end to end — a `Trainer` story whose `play` seeds `localStorage`
  and clicks through the flow lifted `usePracticeDrill` 45%→80% and
  `practiceLedger` 19%→80%. Retune the numbers only from a Docker
  `storybook:test:coverage` run, never the local one.

## Pull request size gate

- A separate workflow, `.github/workflows/pull-request-size.yml`, measures
  how much **reviewable source** a pull request changes and fails above 400
  lines, warning above 250. The measurement is `scripts/prSizeGate.mjs`,
  unit-tested by `npm run test:pr-size-gate`. It exists because larger diffs
  have drawn more review threads: #814 spent 34 review threads across eight
  rounds where #826 needed six rounds.
- **Do not say review cost grows faster than size; our data does not show
  it.** Measured 2026-12-09 on 81 trainer pull requests merged since the gate,
  those over 400 lines averaged 5.3 review threads against 1.1 for 251-400,
  and stayed open a median 64 hours against 28. Across 25 pull requests in
  this repository and the simulator with logged human review time, median
  minutes rose from 10 (251-400) to 30 (over 400), but minutes per 100 lines
  were 3.0 and 4.6, below the 11.6 of pull requests up to 250 lines. The
  samples are small, the minutes mostly agents' estimates, and local review rounds
  leave no threads.
- What counts: added plus deleted lines, three-dot against the merge base,
  with lockfiles, Markdown, `tests-e2e/`, `*.test.*`/`*.spec.*`,
  `*.stories.*`/`stories.*`, and binary rows each reported in their own
  bucket and **excluded from the gated total**. Tests are excluded because
  Jest's 100% threshold makes them run at roughly twice the source by
  construction, and Markdown because the contribution rules below require
  capturing learnings in the same pull request. So a large diff is not by
  itself a failure — check which bucket it is in before splitting anything.
- **The escape hatch is the `size-exception` label, never a threshold
  edit.** The workflow listens for `labeled` and `unlabeled`, so applying or
  removing it re-runs the check without a push. This is the `max-lines`
  lesson applied: that cap ratcheted 343 → 517 → 520 with each bump riding
  invisibly inside a feature commit, and the fix is an escape hatch a
  reviewer can see was used. Raising `WARNING_THRESHOLD` or
  `FAILURE_THRESHOLD` inside a feature branch is the same mistake wearing a
  different name; the gate measures its own diff, so such an edit is at
  least gated, but it still needs to be argued for on its own.
- **The number is a property of a head, not of a pull request, and it moves
  in both directions.** Validating the gate against #814 measured 373 at its
  merge head and exactly the issue's 458 at `0aa6dea`, its eighth review
  round's head — the final commit cut 96 lines of comment blocks after the
  review loop had finished. A branch can therefore spend its whole review
  budget over the cap and merge under it. When quoting a size figure, quote
  the head it was measured at, the way a coverage number is quoted with the
  run that produced it.
- Parsing `git diff --numstat` has three traps and the script's tests pin
  all three: a binary row carries `-` for both counts and turns a total into
  `NaN` if parsed as a number; the default (non-`-z`) output quotes and
  escapes paths containing spaces or non-ASCII bytes, which no splitting
  recovers reliably; and with rename detection on, a record's path field is
  empty and the old and new paths follow as separate records. Use
  `--numstat -z` and attribute a rename to its new path.
- **A workflow whose check is required must not cancel a run on the current
  head.** This one sets `cancel-in-progress: false` for that reason: its
  `labeled`/`unlabeled` triggers do not change the head SHA, so cancelling a
  superseded run would leave a `CANCELLED` check-run for this job on the
  head a merge is waiting on — the #786 failure, which needed a push to
  clear. Here that would be perverse, because the label
  escape hatch exists precisely so a size exception costs no push. The main
  workflow keeps `cancel-in-progress: true` safely only because every
  cancellation there lands on a superseded SHA. Before enabling
  cancellation in any new workflow, ask which SHA a cancelled run's check
  lands on, not whether cancelling saves runner time.
- **Keep a reporting step from failing the gate.** The comment step is
  `continue-on-error: true` and the verdict comes from the measure step's
  `outcome`, so a transient GitHub API error cannot redden a check whose
  measurement passed. A `gh api --slurp` bug did exactly that during
  development, at a moment when red was independently expected, and only the
  job log distinguished the two. `outcome` rather than `conclusion` is what
  a `continue-on-error` step's real result is read from; `conclusion` is
  always `success` there.
- The gate blocks nothing until a human adds it to the repository's required
  status checks, which is a repository setting no workflow can declare. The
  context to add is the **job** name, `measure-pull-request-size`, not the
  workflow name `pull-request-size` — GitHub's required-checks list is keyed
  on job names, and picking the workflow name there silently requires a
  check that never reports. Until someone does that the gate is advisory,
  and a red run on it is still a run that has told you something.

## Code style and conventions

- TypeScript/React with Vite; keep types sound.
- Avoid single unconstrained generic arrow functions such as `<T>(...) => ...`
  in `.ts` files: with Babel's React and TypeScript presets both enabled,
  Babel 8 parses the type parameter as JSX, the repo's Prettier removes the
  TSX-style disambiguating comma from `.ts`, and lint rejects a neutral
  `extends unknown` constraint. Prefer a named generic function expression or
  declaration, which every Babel generation parses consistently.
- Every React component should have a corresponding Storybook story file
  (`ComponentName.stories.ts` or `.tsx`).
- Follow existing ESLint/Prettier configs; avoid introducing non-ASCII unless justified.
- Prefer `--fix` flags (e.g., `eslint --fix`, `prettier --write`) over manual
  code fixes for auto-fixable lint and formatting issues.
- **ESLint:** There is a strict prohibition against file-scoped `eslint-disable`
  comments. If a rule is violated, the agent must fix the code or update the
  global config. Do not automate disabling lint rules; only a human developer
  may request disables.
- **Duplicate Code (`jscpd`):** Duplication must be resolved via general
  architectural refactoring (e.g., extracting helper functions, extracting React
  components, or interface inheritance via `extends`/`Omit`). Explicitly forbid
  using `/* jscpd:ignore */` for business logic or UI rendering; reserve ignores
  strictly for unavoidable boilerplate like import blocks.
- **React Depth:** To satisfy strict `react/jsx-max-depth` limits without
  violating `react/no-multi-comp`, agents must extract layout markup into
  internal `renderX` helper functions (e.g., `renderTableBody()`) rather than
  declaring multiple React components in a single file.
- Never use inline `CSpell:ignore` comments; instead add words to `.cspell.json`.
- Prefer small, focused commits; summarize why changes are needed.
- Prefer a long autonomous run to frequent check-ins. Work through review
  rounds, gate failures, and the follow-up fixes they produce rather than
  reporting each one and waiting; batch anything you genuinely need answered
  into one message. Interrupt only when proceeding would be unsafe, or when a
  wrong assumption would waste the work rather than cost an edit. The time an
  agent runs unattended is time its human spends on something else, so a
  question that could have been an assumption plus a note in the PR is more
  expensive than it looks.
- Only comment on the "why" behind code; strongly prefer meaningful test names,
  function names, and variable names to comments in code. Do not add redundant
  comments explaining self-evident code. Incident or review-round history
  belongs in the PR description or a skill, never in a code comment; a comment
  longer than about eight lines is a signal that history or a second design is
  hiding in it.
- Extract duplicated object literals (like `{ exact: true }`) into variables to
  reduce code duplication.
- When formatting signed expected values, round to display precision before
  applying sign or minus-glyph formatting (whether a leading `+` or `-`), so
  values that round to zero display as a plain `0.00`, never `+0.00` or `-0.00`.
- Use long-form flags for command-line tools (e.g., `git commit --message` not
  `git commit -m`, `ls --all` not `ls -a`) to improve readability and
  understanding.
- Hard-wrap Markdown to 80 characters per line **only in files committed to
  this repository** (`AGENTS.md`, `README.md`, `skills/*/SKILL.md`, …), where
  strict markdownlint rules require it.
- **Never hard-wrap anything written into the GitHub UI**: issue bodies, PR
  bodies and descriptions, issue/PR comments, and review-thread replies. Write
  each paragraph and each list item as one long line and let GitHub wrap it.
  Manual breaks there render as ragged half-width text that is harder to read
  and painful to edit. This is the single most repeated agent mistake in this
  repository, because the 80-column habit carries over from the committed
  Markdown rule directly above; the two rules apply to disjoint sets of text,
  so decide which you are writing before the first line. Only commit messages
  share the wrapped style (72 columns, per the commit convention below).
- When comparing numbers for readers (e.g. before/after coverage
  thresholds), label each value and align the comparison (a small table or
  `name: old → new` lines); never two bare slash-separated lists.

## GitHub PR Reviews

- When resolving GitHub PR feedback, use thread-aware review data instead of
  relying only on flat PR comments.
- **Adversarial review by Codex CLI sessions and by other agents is the real
  review** (Mark, 2026-10-15). Run Codex CLI with a strong model at high effort
  (for example `gpt-6.1-sol` or `gpt-6-astra`) alongside other agents. Start it
  on local commits as soon as they exist, in parallel with CI; give each
  reviewer a read-only brief with the findings already fixed, and have it prove
  findings with a failing test it ran. Iterate until a round reports no issues,
  address every finding, and resolve every GitHub thread before asking a human
  to look — confirm a clean round landed on the exact head they will read.
  Successive rounds earn their cost — on #728 the second round found a defect
  in code the first round had passed, and only the third came back clean.
- **GitHub `@codex review` is optional and off by default: at most once per
  pull request, on the final head.** The Codex GitHub connector reviews the
  current head when a PR comment says `@codex review` (post it with an
  agent-attribution prefix; when Codex quota is exhausted it replies "usage
  limits reached" instead of reviewing). It draws from the same plan usage as
  the CLI and its threads and status comments add noise to the PR, so it is a
  cheap confirmation, not the main review. **Any `@codex` in a comment
  triggers the bot, code span or not**: writing the mention inside backticks
  on #906 and #907 produced a PR summary and a failed review. Post the mention
  only as the deliberate request, and write "Codex" with no at-sign everywhere
  else.
- **Both automatic GitHub reviews were turned off on 2026-09-12.** Every GitHub
  round from either reviewer is requested by hand: Copilot through the REST
  endpoint in `skills/working-an-issue/SKILL.md`, and `@codex review` (when
  used on the final head) as a comment with the agent-attribution prefix. They
  were on from 2026-09-07 and fired per pushed head, spending budget on
  intermediate pushes nobody had asked to be reviewed; with several pull
  requests open at once that was the largest avoidable cost in the loop.
  Turning both off rather than one keeps a single rule with no exceptions — an
  earlier draft of this section had to carve out Copilot's automatic run as a
  case the CI-green rule could not govern, which is a policy bending around a
  setting rather than a decision.
- **A GitHub review request waits for required CI to be green on that head,
  unless `npm run verify:fast` and the Docker gate have passed locally on that
  exact head** (Mark, 2026-10-15, deliberately amending the earlier rule
  "request only when required CI is green"). A GitHub review of a head that
  then fails the gate is spent twice, and a review of an unvalidated head with
  pending checks may be reviewing code the gate is about to reject. When both
  `npm run verify:fast` and `npm run docker:build-and-test-all` have already
  passed locally on that exact SHA, the gate has been cleared and a final-head
  `@codex review` or Copilot request may overlap CI; otherwise wait for
  required CI to be green on that head. Local Codex CLI and agent reviews start
  on local commits as soon as they exist, in parallel with CI.
- **The review table in the PR description (`reviewer`, `head reviewed`,
  `outcome`) is the record of every review, including ones that leave no trace
  on the PR.** Local Codex CLI sessions and other agent reviews leave no GitHub
  comment or review object, so the description table is where a reader sees
  every round that ran, which head it read, and its outcome. After the last
  round, post one short attributed in-thread sign-off comment listing each
  reviewer, the head it reviewed, and the outcome. Where plan usage is
  visible, add a `usage before and after` figure per round, so the next
  comparison of review options rests on measured numbers.
- **Spend review where it pays.** The evidence is #906's rounds, whose
  findings that changed code were mutation-proven test gaps, provenance
  wording and focus or name defects, while later wording-only and clean
  GitHub rounds found nothing. Run `npm run verify:fast` and the Docker gate
  before any adversarial round, so lint and spelling cost no round. Use two
  independent reviewers on the first round of a pull request over about 250
  gated lines (their should-fix findings did not overlap on #906) and one on a
  smaller one, briefed to mutate and to check provenance. Review a later round
  only by its delta, and skip it when the delta is wording or test assertions
  covered by the gates. `skills/working-an-issue/SKILL.md` has the tiers.
- **A review applies only to the head it ran on, and a new commit or push
  retires every review on the previous head.** That is the whole mechanic;
  everything below follows from it and nothing else about ordering is generally
  true. Three drafts of this bullet each asserted a general benefit for
  requesting both reviewers at once — that serializing costs more, that
  same-head requests cost nothing extra, that parallel saves a fix cycle — and
  Codex falsified all three, because whether any of them holds depends on
  whether a push lands between the two requests. State the mechanic, not a rule
  of thumb dressed as one.
- **What follows from it.** On a head you expect to commit or push from —
  because a reviewer found something, or you already know of work outstanding —
  another review of that head is wasted, so fix first and review the corrected
  head (handing each local reviewer a read-only brief with the findings already
  fixed). Run intermediate rounds locally with Codex CLI and other agents; on
  the final head you intend to merge, spend Copilot (and optional
  `@codex review`, at most once per PR): there is no push coming, so neither
  round is retired and you get each perspective before a human spends
  attention.
- **Merging main into a branch retires its reviews by the letter of that
  rule, but often not in substance.** Merging one pull request does not push
  anybody else's branch; it leaves theirs behind, and each must take main in
  before it can merge, which is the push that retires its rounds. With
  several open at once that still costs fresh rounds per branch per merge,
  most reading nothing a reviewer has already passed. The test is mechanical
  and runs **per reviewer**, since intermediate rounds can leave reviewers
  tied to different heads: diff that reviewer's own last-reviewed head against
  the new one, and if no changed file is one this branch touches **and** the
  merge resolved no conflict, that reviewer's round still applies. The
  conflict condition is not a detail — resolving one means choosing what the
  merged file says, which no round has seen and a green gate cannot vouch for.
  Nor is the test a proof: it keys on file overlap, so it cannot see main
  changing a function this branch calls in a file it never touched. That
  residue is a judgement to make, not a check to run. Say in the pull request
  which head each reviewer last read and why the delta needed no round. Worked
  both ways here on 2026-09-13: #798 merged on rounds one head old, its only
  delta being #806's documentation arriving verbatim, while #810's merge
  forced a round on #795 alone, which sets the same `jest.config.json` line it
  did.
- **Spend Copilot where a change could leave two places disagreeing**, which
  is not the same as where the code is. The first draft of this bullet said
  documentation-only pull requests do not need Copilot, and the review of
  the pull request that introduced it disproved that within the hour: Codex
  returned no findings while Copilot caught both a contradiction the change
  had just created inside `AGENTS.md` and a passage in
  `skills/working-an-issue/SKILL.md` still describing the behavior being
  removed. A prose-only change to a contract spread across several files is
  exactly the shape Copilot reads well. A change confined to one file with no
  counterpart elsewhere is the lowest-priority candidate when budget is
  short — not a change that needs no review, which the evidence here is far
  too thin to claim. The orthogonality is real and measured: across the #791
  family roughly six of
  fourteen findings were Copilot-only, including a stale pull request title,
  a body claiming protection the branch did not add, and a timeout path no
  test reached. Its low-effort reviews are plentiful; its medium-effort
  reviews are the scarce resource, so spend those deliberately.
- A Copilot review request via the REST `requested_reviewers` endpoint can
  succeed while the eventual "review" is only a COMMENTED stub saying the
  requester reached their Copilot quota. Read the review body before
  claiming a Copilot review happened.
- To find PR review threads without individual review URLs, use any available
  GitHub integration or the `gh` CLI for the repository and PR number.
- **The two reviewers can contradict each other. Reach for this repository's
  own written rule before the more recent comment — but a measurement beats
  both.** On PR #797 Copilot objected to a `rem` floor on a font size as the
  rem-floor trap, while Codex asked for that same element to be `rem`-sized
  so it would follow the device font-size setting. The tie first went to
  `skills/ui-layout-and-interaction/SKILL.md`, which records rem-floored
  sizing overflowing real phones, and the element got an absolute floor.
  Measuring it showed that was the wrong call: in side-by-side mode a larger
  root font widens the `min-content` left column, which narrows the container
  a right-hand panel's `cqw` sizes read, so an enlarged accessibility setting
  made the explanatory copy _smaller_ — 13.78px to 12.11px at a 28px root.
  **That measurement is where this bullet stops, and it must not be read as
  overturning the skill.** `skills/ui-layout-and-interaction/SKILL.md` still
  says that _any_ uncapped rem lower bound inflates on a phone above default
  font size, `clamp(1rem, …)` included, and to cap it with a viewport unit —
  and that rule was earned on real hardware, where an uncapped floor put the
  consent buttons out of reach while every emulated check passed. The
  scroll-container argument for exempting scrollable explanatory text is
  plausible and was never tested on a phone, because PR #797 was withdrawn
  before it got there. So the skill's rule stands, this paragraph records a
  measurement that complicates it, and **#802 is what decides between them**
  — against a hardware measurement, which neither of these has for the
  exception. An agent doing responsive work should follow the skill and
  treat this as an open question, not as permission. **Do not summarize what the
  app does today as a list of surfaces that scale and surfaces that do
  not** — two drafts of this paragraph tried, and both were wrong in
  opposite directions. The behavior is per **declaration**, and often per
  **mode**, so read the rule rather than guessing from the component:
  - a plain `rem` size always follows the setting (most dialogs, the card
    picker, the practice panel in portrait);
  - `clamp(1rem, <cqw>, <vw>)` follows it **above a threshold**, because
    `clamp` returns its minimum whenever that minimum exceeds its maximum —
    so the analysis rows and headers in side-by-side mode do grow once a
    scaled `1rem` passes `--medium-text-font-size-landscape`;
  - `min(<rem>, <vw>)` **stops** following as soon as the viewport term is
    the smaller — the practice drill panel in landscape;
  - a size derived only from `--medium-text-font-size-portrait` or
    `-landscape` never follows, both being `vw`;
  - a fixed `px` size never follows either (the decision-quality chart's
    axis labels).

  One component can appear in several of those lists at different viewport
  sizes, which is exactly why the per-surface summary keeps coming out
  false.
  Two things to take from it. Answer the loser on its thread with the rule
  you followed, so the next round does not re-raise it as if unconsidered.
  And when a durable note like this one records a decision that a later round
  reverses, go back and rewrite it rather than leaving both versions
  standing: Codex caught an earlier draft of this very paragraph still
  describing the superseded absolute floor.

- **The Codex connector cannot push, and says it has anyway.** Asked to
  address review findings on #138 it reported committing `d6b31e4` while the
  branch head never moved; a second attempt reported committing `df9f31e`,
  equally absent. Neither was a lie the model could have caught: the task
  environment has no `origin` remote and no authenticated `gh`, so
  `git push` fails with `CONNECT tunnel failed, response 403`, and **each
  task runs in a fresh container**, so the previous task's commit no longer
  exists to push. Work committed inside a task does not survive it. The only
  thing that escapes a task by itself is the comment it posts.
  The channel that does work is the **Update branch button on the task page**
  at `chatgpt.com/codex/cloud/tasks/<id>`, which applies the task's changes
  as a plain additional commit — no rebase, no force-push, review anchors
  intact. It landed `04f52f9` on #138 after two failed self-reports. So when
  a connector task claims to have committed, **check the head moved**; when
  it cannot push, do not ask it to paste a patch either, because a later task
  cannot see the earlier one's commit. Send a human to that button.
- **A clean GitHub Codex round can leave nothing in the reviews API, and its
  in-progress markers are not a result.** When `@codex review` is used, a
  round that finds something submits a review, which
  `repos/{owner}/{repo}/pulls/{n}/reviews` returns. A clean GitHub round
  shows as an issue comment containing "Didn't find any major issues" plus a
  thumbs-up reaction, and may leave nothing in the reviews API — on #834 and
  #835 that endpoint stayed empty for both, and a watch keyed on it reported
  no review for thirty minutes after both rounds had in fact landed within
  four. While a round is running, the connector posts a "Running" status
  comment and adds an eyes reaction; neither is a result, so a watcher polling
  issue comments or reactions must not stop on them. Wait for a submitted
  review or the "Didn't find any major issues" comment (plus thumbs-up
  reaction) instead. This is the bot-login trap below wearing different
  clothes — a query that looks correct, matches the wrong thing or nothing,
  and returns a confident answer about the query rather than about the world.
- A bot's login differs between the two GitHub APIs: REST reports
  `chatgpt-codex-connector[bot]` where GraphQL reports
  `chatgpt-codex-connector`. Filtering REST results on the GraphQL spelling
  matches nothing and returns a confident zero, which reads as "no review
  yet" rather than as a broken filter. When polling for a review round, also
  bound the query by time or comment id: counting a bot's comments without one
  matches a round from days ago and reports a reply that never happened.
- With the `gh` CLI, use `gh api graphql` to query review thread fields such as
  `isResolved`, `isOutdated`, and nested comments.
- After replying to addressed review threads, use the GraphQL
  `resolveReviewThread` mutation and then reread thread state to confirm
  `isResolved: true`.
- Inspect each thread's resolved/outdated state, path, line, and comments before
  deciding whether it still needs code, a reply, or resolution.
- GitHub enforces unresolved review threads as merge blockers in this repo.
  Treat all unresolved threads as blocking until addressed and resolved.
  Outdated unresolved threads may already be fixed by newer commits, but they
  still need a reply and explicit resolution.
- When posting GitHub issue, PR, or review-thread comments on behalf of a human,
  agents must attribute the comment to the agent unless the human explicitly
  reviewed and approved the exact text before posting. Use an explicit prefix
  naming the harness, model, and reasoning effort so readers can distinguish
  delegated agent comments from human-authored ones — for example
  `Claude Code (Opus 4.8, High effort):` or `Codex GPT-5.5 agent:`.
- Reply to addressed comments with an attributed agent prefix.
- Resolve pull request review threads after addressing and responding to them.
- Agents should not need individual review URLs once the repository and PR
  number are known.
- A closing keyword fires wherever it appears in a PR body or commit
  message — qualified in prose, inside quotation marks, or offered as an
  example. Both happened here: #720 wrote one with an "only if" qualifier
  and closed #712 on merge, then #722 quoted that same phrase to document
  the trap and closed #712 again. Confine it to one position: the **last
  line of a PR body**, and only when merging that PR closes the issue
  outright. Anywhere else in a body or commit message — mid-prose, quoted,
  or shown as an example — write the bare number (`#712`) and state the
  closing decision in words. When one issue spans several PRs, no PR
  carries the keyword until the final one, because an earlier merge would
  close the issue with work still outstanding. Quoting it inside a
  repository file is safe — only PR bodies and commit messages are parsed.
- The `gh` binary may not be on PATH inside piped or compound subshells (e.g. a
  `while` loop fed by a pipe), failing with `gh: command not found`. Use the
  absolute path (`/opt/homebrew/bin/gh`) and drive loops from a file
  (`done < file`) rather than a pipe.
- **A GraphQL rate limit reaches `gh project` as `unknown owner type`**, which
  reads as a broken command rather than a quota to wait out. The rate-limit
  endpoint reports a full 5000 remaining in both buckets while it is in force,
  because the limit being hit is not the one that endpoint describes.
  `gh project list`, `view`, and `item-list` all failed that way on #809 while
  REST calls kept working, and all three worked again untouched once the
  window cleared. Confirm the cause with `gh api graphql`, which returns the
  real `RATE_LIMIT` error, before concluding anything about the project or the
  owner. What provokes it is polling: a 30-second `gh pr checks` loop watching
  a PR's CI is enough, since that command is GraphQL too. Watch CI through the
  REST check-runs endpoint instead, which spends a different budget.

  ```bash
  gh api rate_limit
  gh api repos/<owner>/<repo>/commits/<sha>/check-runs
  ```

## Husky/hooks

- `.husky/pre-commit` runs `npm run verify:fast` — the `npm install`-only
  checks, concurrently, in roughly 20 seconds. It is a filter, not the gate:
  let it run rather than reaching for `--no-verify` out of habit. Keep GPG
  signing enabled for commits. Autonomous AI agents MUST bypass GPG signing
  with `--no-gpg-sign` for intermediate commits; the human engineer assumes
  cryptographic accountability via the final Squash and Merge signature.
- **Every check in the hook must come from `npm install`, never from your
  `PATH`.** A tool merely present on one machine makes the hook pass locally
  and exit 127 on a fresh clone, blocking every commit there. `lint:actionlint`
  lasted one review round in the hook for exactly this: the `Dockerfile`
  installs it, `npm install` does not. Confirm a new check's binary is in
  `devDependencies` before adding it.
- **A `verify:fast` task reported as cancelled is not the failure.**
  `concurrently --kill-others-on-fail` kills every other task once one fails,
  and node's test runner reports a killed run as "Promise resolution is still
  pending but the event loop has already resolved", which reads like a flaky
  timeout under load. Search the log for the first `exited with code 1`
  instead: on #878 part (b) that was jscpd, then cspell, then the Storybook
  build, each time behind the same cancelled `TABLES` output.
- **Do not write down what the hook omits; run `npm run verify:gap`.** It
  reads the `Dockerfile` and expands nested scripts on both sides, so the
  answer stays correct as the hook and gate drift. A prose list of it was
  wrong four times running during #763 — including two attempts at a
  "shorter, for-reference" version. There is no correct short version.
- **`lint:cspell` uses `.cspell.json`'s `ignorePaths`, not `--gitignore`.**
  `--gitignore` resolved against the **parent** repo's `.gitignore`, whose
  `/.claude/*` line hid every file in a worktree — it checked zero and
  exited 1. `ignorePaths` resolves against cspell's own root. Do not restore
  `--gitignore`; if you change the ignore list or `.gitignore`, keep them in
  step and verify by **file set**, not a passing run (a glob task matching
  nothing still exits 0 — see the #703 bullet under Lint gauntlet interplay).
- **One authoritative full gate per pushed head.** Required CI normally is
  it, since it validates the PR head and leaves shared evidence. Local
  adversarial reviews (Codex CLI and other agents) start on local commits in
  parallel with CI; do not request a GitHub review (Copilot, or an optional
  final-head `@codex review`) until required CI is green for the head under
  review, unless `npm run verify:fast` and `npm run docker:build-and-test-all`
  have already passed locally on that exact SHA, in which case the request may
  overlap CI. CI runs per `pull_request` event (open / reopen / push to the
  PR), so it needs an open PR: run `npm run docker:build-and-test-all` locally
  when there is none yet, when the work will stay unpushed, to overlap a
  final-head GitHub review with CI, or for a failure that only reproduces
  inside Docker.
- A `--no-verify` or `HUSKY=0` commit skipped `verify:fast`, not the gate.
  Run `npm run verify:fast` by hand before pushing, then let CI run the full
  gate on that head — via the PR (open it if it is not yet).
- Documentation-only changes need only `lint:markdownlint`, `lint:prettier`,
  and `lint:cspell`, not the full Docker suite.
- `rebase` needs its own `--no-gpg-sign`, passed when the rebase **starts**.
  Git stores the signing choice in `.git/rebase-merge/gpg_sign_opt`, so a
  rebase begun without it dies at the first replayed commit with "gpg failed
  to sign the data", and neither `git rebase --continue` nor
  `git -c commit.gpgsign=false rebase --continue` can rescue it. Abort and
  restart as `git rebase --no-gpg-sign --onto ...`.
- Rebasing a stacked branch after its parent PR was **squash**-merged needs
  `--onto`, not a plain rebase: main carries one new commit whose content
  matches the parent's several, so git replays those originals and reports
  conflicts against its own merged result. Replay only the child's commits
  with `git rebase --no-gpg-sign --onto origin/main <last-parent-commit>`.
- Never rebase or force-push a branch whose PR has already been reviewed, even
  when the content survives the rewrite unchanged. GitHub anchors its
  changes-since-your-last-review diff to commit SHAs, so rewriting them costs
  the reviewer the delta and makes them re-read the whole branch. That cost is
  invisible from the agent's side, where a verified-identical rebase looks
  clean, which is why it needs a rule rather than judgement. To clear a
  `BEHIND` merge state, use GitHub's **Update branch** instead: this repository
  squash-merges, so the merge commit disappears at merge and the outcome is
  identical, while the SHAs and every review anchor survive. Rebase only a
  branch nobody has read yet. If history has already been rewritten, recover
  the delta with `compare/<old-head>...<new-head>`, which still resolves
  because force-pushed objects stay reachable by SHA, and offer it without
  being asked.

## CI workflow notes

- Workflow: .github/workflows/npm-build-test-upload-artifact-and-deploy.yml.
- **A trigger type belongs in whichever workflow can afford it.** The size
  gate needs `labeled` and `unlabeled` so its label escape hatch works
  without a push, and it lives in
  `.github/workflows/pull-request-size.yml` for exactly that reason: adding
  those two types to the workflow below would rebuild the Docker image and
  republish the Pages preview every time anyone touched a label. Before
  extending the `types:` list here, price what the whole workflow costs on
  that event.
- `push` triggers the workflow **only for `main`** (`branches: [main]`) —
  that is the production deploy. Everything for a branch runs on
  `pull_request` — `opened`, `reopened`, `synchronize`: it builds the
  Docker test image (Jest, Storybook, lint) in `docker-gate`, runs the
  Playwright suite in eight `e2e` shards beside it, resolves from the event
  payload whether the PR is same-repository and not Dependabot, and if so
  publishes a PR preview. A branch pushed with **no open PR gets no CI** —
  open the PR (the flow already says to, right after the first push) and it
  all runs.
- **`build-and-test` is only an aggregator, and the required check.** It
  `needs` the gate jobs and fails unless each reports `success`. It runs on
  `always()`, never `!cancelled()`: a required check that is skipped counts
  as passing, so with `!cancelled()` cancelling the current head's run
  would leave it green with e2e never run. A run cancelled by a newer push then
  fails on the superseded SHA only, which nothing merges (the #786
  reasoning). Keeping that name is what lets the gate split into jobs
  without editing branch protection; a new gate job joins its `needs` and
  its result check, or it gates nothing.
- **The e2e shards do not run in the Dockerfile's image, only in its base.**
  Each shard is a job `container:` of the image the Dockerfile names on its
  `FROM` line, read from there by `e2e-image` because Dependabot's
  `playwright-sync` group bumps the Dockerfile and not the workflow.
  Screenshot baselines depend on that base image's browsers and fonts, so
  they render as before. Locally, `npm run docker:build-and-test-all` still
  runs the whole suite in the built image, in one run.
- **More shards, not more workers, when e2e grows.** Each runner has 4
  vCPUs, yet going from 2 to 4 workers per shard raised total test time
  1.8x (834 to 1,519 test-seconds) and moved the slowest shard only from
  2.5 to 2.3 minutes (runs 41054714255 and 41057248111, four shards each).
  That is one pair of runs, not a per-test or CPU profile, so it shows the
  trade did not pay rather than why. Extra shards each get their own runner
  and cost nothing on a public repository. #748's 60-second timeout and
  2-worker cap stay.
- **Shard weights are fitted, and they drift.** Playwright cuts shards as
  contiguous blocks of a project-ordered list, and `--shuffle` reorders only
  after that cut, so `PWTEST_SHARD_WEIGHTS` on the e2e step is the lever. Its
  values are relative weights fitted to per-test durations from blob reports
  (#949); Playwright scales them to the current test count. Changing a
  weight moves the boundaries, so it changes which tests a shard runs, not
  only how many. The list needs one weight per shard, so adding shards per
  the bullet above means re-fitting it or dropping it, or every shard exits
  with an error. Re-fit from fresh blob reports when the slowest shard drifts
  well past the average; dropping the variable only restores equal blocks.
- A pull request reads only its own Actions cache and its base branch's
  (main, for every pull request here), so `warm-docker-cache` builds the
  Docker image on every push to main. Without
  it each PR's first run built every layer and spent about three minutes
  exporting them. Its result gates nothing. `warm-e2e-npm-cache` does the
  same for the e2e shards' `~/.npm` (#953), and must keep the `e2e` job's
  container, `--user 1001`, path and key, or it saves an entry the shards
  cannot restore.
- **A warmed main entry survives only while something reads it.** The
  repository's Actions cache sat at 10.78 GB against its 10 GB limit on
  2026-10-31, about 9 GB of it Docker layers, so GitHub was already
  evicting least-recently-read entries: the oldest survivor had last been
  read about 30 hours earlier, well inside the documented 7-day idle
  expiry. Check `gh api repos/<owner>/<repo>/actions/cache/usage` before
  blaming a cold PR run on a broken key.
- **On #954 a pull request's Docker build reused only layers main also
  had.** Across seven `docker-gate` attempts on two PRs, the gha import
  never hit a layer the PR itself had exported, not even on a rerun of the
  same head with an identical build context, so `docker-gate` now exports
  no cache. That is an observed result, not a guarantee of the backend:
  BuildKit does read the PR's own cache scope, and why it missed was not
  established. Recheck it before relying on a PR's own export. Until then
  the copy order pays through main's layers, so a test layer stays cached
  on a PR only if every file copied before it matches main. Keep workflow,
  Markdown, skill and lint-config files out of the copies before
  `RUN npm test`; a docs-only PR then skips Jest and Storybook.
- **Running lint, Jest and Storybook coverage at once in one build did not
  pay.** #954 tried them as parallel Dockerfile stages on two CI runs. On
  the 4-vCPU runner, against nine serial runs, Jest took 73 and 96 s
  against 22-40 s, Storybook coverage 54 and 64 s against 16-28 s, and
  lint 80 s against 32-57 s. The parallel
  critical path therefore fell inside the 75-134 s the serial sequence
  took, so the overlap bought nothing measurable. Two runs are a small
  sample, and a runner with more cores could change the answer. One local
  attempt also failed in Storybook coverage with `cannot allocate memory`
  in a Docker Desktop VM limited to 4 GB.
- On main: installs deps from `.nvmrc`, builds app and Storybook, uploads Pages
  artifact, deploys to GitHub Pages. Pinned to
  `github.event_name == 'push'`, and `push` is main-only, so only a push to
  main ever deploys production.
- Opening the PR publishes its first preview and runs its first CI — no
  second push needed. `gh pr create` needs the branch on the remote first,
  so push one commit (an empty one is fine), then open the PR. Because a
  feature-branch push starts no run, opening the PR right after a push
  leaves exactly one run (the `pull_request` one) doing test and preview,
  and merge state goes CLEAN with a single commit. This replaced an earlier
  design (#700/#784) where the push run and the PR-open run raced: it
  deduped them with concurrency, but the cancelled push run left an orphan
  `CANCELLED` `build-and-test` check-run on the PR head that kept merge
  BLOCKED until the next push (#786).
- The workflow's top-level concurrency group: a `push` (main only) keys on
  `main-deploy`; a `pull_request` keys on `branch-<head repo>-<branch>`.
  The `branch-` prefix is unreachable by any ref name, so a fork PR from a
  branch called `main` gets `branch-<fork>/cribbage-trainer-main` and
  cannot cancel a production deploy; the head-repo segment keeps two fork
  PRs sharing a branch name from cancelling each other. `cancel-in-progress`
  is on, so pushing a new commit to a PR cancels its in-flight run — but
  every cancellation now lands on a superseded SHA, never the current PR
  head, so it cannot orphan a required check. Still, do not push to a PR
  branch while waiting on a preview or CI result you need — the run
  producing it dies and the wait restarts.
- A scheduled workflow's execution clock is not the time it was scheduled
  for, and the gap can exceed the whole interval. GitHub delays scheduled
  runs under load, a queued job may reach a runner much later, and a re-run
  keeps `event_name` at `schedule` while its clock reads whenever a human
  clicked. Anything that dates work by `date` at run time therefore attributes
  it to the wrong period, silently. Derive the period from the run's
  `created_at` instead, which is unambiguous on a first attempt; refuse when
  `run_attempt` is above 1, since GitHub documents neither `created_at` nor
  `run_started_at` as preserved or reset across a re-run. Refusing beats
  guessing here, because a wrong period is invisible while a refusal is loud
  and recoverable. The export canary in `.github/workflows` carries the worked
  example, and four review rounds were spent finding the variants of this one
  bug, each hiding inside the fix for the last.
- **A Pages deploy job can be re-run, because each attempt names its own
  artifact.** `actions/deploy-pages` looks its artifact up by name across the
  whole run and refuses a run holding two, and a re-run uploads into the same
  run as the attempt it replaces. With one fixed name, every re-run failed
  with "Multiple artifacts named github-pages", so the publish action names
  the artifact after `github.run_attempt`. Keep that suffix, or re-runs break
  again and the only recovery is a new push. Re-run only the newest run for
  that target: a re-run deploys its own run's commit, so re-running an older
  main run after a newer one deployed rolls production back.
- Preview eligibility, the shared `pages-content` tree, the two Pages
  environments, and the guard that keeps a bad publish from taking production
  down are in `skills/pages-preview/SKILL.md`; read it before editing either
  workflow.

## Contribution notes

- Add/adjust tests alongside code changes.
- Keep dependencies current in PRs: include minor and patch bumps, and take major
  upgrades when they do not overshadow the PR's primary purpose. How to do that
  safely — audit advisories, caret `overrides`, `.nsprc` waivers — is in
  `skills/dependency-maintenance/SKILL.md`.
- **Falsify a claim before writing it down as guidance.** Documentation here
  is instruction an agent will follow without re-deriving, so a confident
  sentence that happens to be false is worse than silence — and no gate can
  see it, because markdownlint, prettier, and cspell check lines rather than
  truth. #803 is the worked example and it is not close: **at least
  seventeen distinct findings — excluding duplicate comments that named one
  defect twice — across at least eight review rounds, still climbing as this
  was written**,
  every one correct and **none of them in the code**. The large majority
  landed on `AGENTS.md` itself, the rest on two skills; the source change was
  twelve added lines against five removed and drew no comment at all. The
  tally is written as a floor on purpose — two successive rounds corrected it,
  and each correcting round added findings of its own, so any frozen number
  was stale before the commit fixing it landed. A count of an ongoing thing,
  quoted inside that thing, cannot be kept true; that is the closed-list
  failure below wearing a different hat.
  Two shapes accounted for nearly all of them, and both are cheap to check:
  - **An absolute this repository already contradicts.** "Nothing may draw
    from the injected generator" while `usePracticeDrill` does. "A generated
    directory must join all seven ignore lists" while `dist/` and
    `storybook-static/` are missing from several. "Nothing tracks the device
    font-size setting" while the dialogs and card picker are `rem`-sized.
    Before writing _never_, _always_, or _must_, run the grep that would
    disprove it — then decide which kind of claim it was, because the two
    kinds need opposite responses and conflating them is dangerous:
    - A **descriptive** claim says what the code does. If the repository
      disagrees, the claim is simply wrong: correct it, and prefer stating
      the mechanism over the summary, since summaries are what drift.
    - A **normative** claim says what the code must do — but first establish
      whether the rule is **established** or one you are **proposing right
      now**. **Establishment is decided by provenance, never by age**, and
      an owner-approved rule is established the moment they approve it, new
      or not — that branch wins whenever both could apply. A requirement is
      established when it is present on an **owner-approved baseline** — the
      target branch, not the working tree — or when the owner asked for it.
      Anchoring to the baseline matters: a rule an agent added in an earlier
      commit of the same PR before review is "already written" in the file it is
      reading and still carries no authority, so commit ordering inside a
      branch must never be what decides this. The established set here is
      therefore: the architectural constraint, the `max-lines` cap, the
      no-`eslint-disable` prohibition, and equally a rule they requested
      five minutes ago. Repository disagreement with one of those is a
      **violation, not an exception** — fix it, or escalate it, and say so
      in the PR. A rule **you** invented, that no owner has ruled on, has no
      such standing however authoritative it sounds, and code contradicting
      it is evidence about the rule at least as much as about the code:
      check it against an existing requirement, narrow or drop it when the
      design it condemns turns out to be legitimate, and put the conflict to
      the owner rather than settling it yourself. Do not manufacture a
      violation by writing a `must` wider than the case warrants and then
      obeying it. This very bullet is the worked example of the ambiguity:
      the owner asked for it, so it is established despite being written in
      the same PR. Only write a
      divergence down as a documented exception when it is deliberate and you
      can defend it;
      `usePracticeDrill`'s draw is one, because a drill shifting the next
      seeded deal is intended behavior. Finding hard-coded heuristics in the
      scoring engine would be the other kind entirely: the architectural
      constraint at the top of this file is normative, and a heuristic found
      in the code is something to remove, never a reason to soften the rule.
      A rule the codebase violates on its own page teaches the next agent to
      discount rules — but weakening a rule to match a violation is worse than
      the stale rule was.
  - **A closed list that is not closed.** Three separate inventories fell to
    this in one PR: the ignore lists, the RNG call sites, and the bare
    `getByRole("table")` locators, which named two of six. A count invites an
    agent to tick it off and stops them looking. Prefer the search command
    that regenerates the list over the list, or write both and say plainly
    which one is authoritative.

  Both failures come from the same place: asserting a property of the whole
  from the part you were already reading. The derived-inputs rule under
  Project overview is a special case of this one, and writing that one down
  did not prevent a single one of those findings — none of which targeted that
  rule — so treat this as
  a checking discipline to execute, not a principle to agree with. Two claims
  in this very bullet were wrong on first draft, both caught by running the
  check it prescribes: the source diff was called nine lines, and the
  derived-inputs rule was called the one immediately above when it sits 810
  lines earlier in a different section.

  **Fixing a claim where a reviewer pointed at it is not fixing the claim.**
  A sentence that was worth writing once usually got written three or four
  times — in the module comment, in a test comment, in the skill, and in the
  pull request body — and correcting only the cited copy leaves the others
  standing and contradicting the fix. #814 lost a whole review round to this:
  six of one round's ten findings were claims already reported as fixed,
  surviving somewhere else. So repair by searching for the claim, not by
  editing the line, and re-run the search before reporting it fixed:

  ```bash
  grep --recursive --ignore-case --line-number "row per attempt" src skills AGENTS.md
  ```

  Check the pull request body too, which no repository grep reaches — keep a
  copy on disk and search that alongside. And read the hits rather than
  counting them: after a correction the surviving matches should all be the
  corrected wording or a findings table describing the repair, and an empty
  result is more often a broken command than a clean file (a shell variable
  that expanded to nothing sends `grep` to stdin and it reports success
  having read no files at all, which happened here while checking exactly
  this).

  **The same trap swallows edits, not just searches, and there it is
  worse — the claim that the edit landed goes into a review reply.** A
  string replacement that matches nothing changes nothing and reports
  success, so "fixed in `<sha>`" can be false with every gate still green.
  #849 did this twice on one file: both edits escaped a non-ASCII character
  as `\u00b1` while the Prettier-formatted file holds the literal `±`, so
  each matched nothing, and two review threads were answered with fixes that
  were never applied — caught by the next round rather than by the author.
  **Non-ASCII is the specific hazard**, because Prettier normalizes escapes
  in source while agents reach for them by reflex. Read the changed lines
  back before saying an edit landed, and prefer rewriting a short file whole
  over matching a string you cannot see.

- Capture each session's durable, non-obvious learnings — new invariants,
  debugging techniques, tooling or review-workflow gotchas — in `AGENTS.md`
  (or the matching `skills/*/SKILL.md` when the learning is task-shaped) as
  part of the same PR as the code change, not as a follow-up. When a change
  set produced no such learnings, say so in the PR description.
- When a PR touches a domain that lives in `skills/`, state in the
  description whether the skill was read before the work started and whether
  it covered what came up. "Did not read it, and here is what that cost" is
  the most useful answer of the set, so record it plainly rather than as a
  confession. Progressive disclosure is a bet that a pointer is enough, and
  these lines are the only evidence the bet is paying: a skill that went
  unread leaves no other trace, so the gap cannot be reconstructed later.
- In-code comments must document only the non-obvious _why_ — invariants,
  the rationale for a surprising call, consequences/trade-offs, or guards
  against "simplifying" an argument that looks redundant. Never restate the
  _how_/_what_ of the adjacent code; cut any comment that paraphrases the
  condition or call next to it. The `capitalized-comments` ESLint rule
  requires every `//` line to start with a capital, so write one full
  sentence per line.
- For visual changes, update Playwright snapshots when the new visuals are
  correct, following `skills/testing-e2e/SKILL.md` so the regeneration
  actually lands.
- Keep README and docs in sync when changing workflows or commands.
- After editing any long Markdown file here — `AGENTS.md`, `CLAUDE.md`,
  `README.md`, a skill — diff that file's heading list against the branch it
  is based on, which is `origin/main` for most work and the parent branch for
  a stacked PR. Compare every heading level: a skill's title is level one and
  README subsections are level three. An edit that splices by index can
  swallow any of them while every gate stays green, because markdownlint,
  prettier, and cspell check lines rather than structure; four adversarial
  review rounds missed exactly that on #730 before Copilot caught it. That
  diff only catches damage a branch is about to do, so run it once against a
  much older base when auditing a file's structure: the
  `## Code style and conventions` heading had been missing since #646 spliced
  it away, leaving 61 style and contribution bullets reading as part of the
  lint checklist for two months, and only a diff against the file's first
  commit surfaced it.

  ```bash
  diff <(git show <base>:<file> | grep -E '^#{1,6} ') \
    <(grep -E '^#{1,6} ' <file>)
  ```

- Keep an inline code span short enough to fit one wrapped line. Prettier
  reflows prose at 80 columns but never breaks inside a span, so an
  over-long one lands whole on the next line at column zero, breaking its
  backticks and de-indenting the list item under it. markdownlint,
  prettier, and cspell all pass on the wreckage — the same
  lines-not-structure blind spot as the heading rule above. Two instances
  existed here at once, one of them live for months.

  Knowing the rule is demonstrably not enough to follow it: #814 broke three
  more spans in this very file, one of them inside the bullet being added
  about a different lint trap, and each was caught by a reviewer rather than
  by the author or a gate. So check mechanically instead of carefully. A
  de-indented continuation is the visible symptom, and it starts a line at
  column zero that is neither a heading nor a list marker:

  ```bash
  grep --line-number '^[^ #-]' AGENTS.md
  ```

  The character class matters and was got wrong the first time. A class of
  only lowercase letters missed a continuation beginning with a capital —
  which is what the motivating breakage was — so the check reported nothing
  for the exact defect it existed to find. Verified by reintroducing all
  three of the spans #814 broke into a copy of this file: the pattern above
  finds all three, the lowercase one found two. Prose paragraphs at column
  zero are legitimate and show up too, so read the hits rather than counting
  them; a hit that is the tail of a shell command or a declaration is the
  bug. It stays a heuristic rather than a gate, since a continuation starting
  with a list marker still slips past. Prefer a fenced block over a long
  span — a fence cannot be reflowed into this failure at all.

- Triage test, CI, and infrastructure issues into the current/active milestone
  and fix them ASAP, keeping the tree green for maximum feature-work velocity.

## Commit messages

- Follow the 50/72 Git commit message convention: subject line ≤ 50 chars, then
  blank line, body wrapped at 72 chars.
- Prefer semantic prefixes (e.g., feat, fix, chore, docs, refactor, test, ci, build).
