---
name: testing-e2e
description: Use before writing or debugging a Playwright spec, regenerating screenshot baselines, or diagnosing a rendered-layout bug in the browser — covers locator pitfalls, measurement techniques, and how snapshot updates actually land.
compatibility: Requires Playwright and docker for baseline regeneration.
---

# Playwright end-to-end and visual regression testing

**Description:** Locator and measurement pitfalls when writing Playwright
specs or debugging rendered layout, plus the rules for regenerating screenshot
baselines so CI agrees with what was generated locally.

**Playwright and UI-layout debugging:**

- Analysis-row text (e.g. `K♥Q♠10♦9♣(6♠5♠)`) is rendered in the **active
  sort order**; a deep link or click that sets `sort=ascending` reverses the
  row text (`9♣10♦Q♠K♥(5♠6♠)`). Don't reuse row-text constants across tests
  with different sort orders.
- `locator.innerText()` captures per-element newlines, but `toHaveText()`
  compares normalized text — comparing one against the other fails even when
  content matches. Assert against explicit expected strings instead of
  captured `innerText`.
- `getByRole(role, { name })` matches the accessible name as a
  **case-insensitive substring**, not an exact string. A header/button label
  that is a substring of another control's name causes strict-mode collisions
  (e.g. a sort label containing "crib" also matched the "Crib" button; "Deal" is
  a substring of "dealer"; "Net"/"Hand"/"Play" likewise collide if reused in
  prose). Keep visible and aria labels mutually non-substring. Note Testing
  Library's `getByRole` uses exact/regex matching, so the same name can pass in
  Jest yet fail the Playwright strict-mode locator.
- CSS-module class names are hashed at build time, so a `page.evaluate`-injected
  `<style>` that targets literal selectors like `.hand-column` silently no-ops.
  To trial layout variants, edit the real `*.module.css` (Vite HMR applies it
  live) and re-measure — do not inject literal-class overrides.
- To diagnose numeric-column alignment, measure rendered glyph bounds with a
  `Range` over the cell (`range.selectNodeContents(td)` then
  `getBoundingClientRect().right`) and compare a positive vs a negative row; the
  `td`'s own right edge will not reveal the gap.
- The six hand cards are `<label>` elements inside the hand `<ul>` and expose
  the ARIA role `generic`, not `listitem`; locate them with CSS locators such
  as `page.locator("ul").first().locator("label")`.
- When fixing a rendering bug, add a Playwright guard for it and negative-check
  the guard: stash the fix, confirm the new test fails against the broken CSS,
  then restore. A guard that was never seen failing proves nothing.
- **Change a page's viewport only through `applyViewportSize` in
  `tests-e2e/layoutMeasurements.ts`; `no-restricted-properties` rejects a
  bare `setViewportSize`.** Playwright 1.64's mobile WebKit (still so in
  1.64.1) drops the first `setViewportSize` call after a load when it grows
  the page from 664 to 844: `innerHeight` reads 844 while
  `documentElement.clientHeight`, `visualViewport` and every `100%` height
  stay at 664, the iPhone 12 preset's height. Shrinking, any later call, and
  a reload all land correctly, and 1.63 had no such gap. On #902 that put
  content past y 664 at an in-viewport ratio of 0 and failed four Mobile
  Safari layout specs, while Chromium measured the same page correctly. The
  rows a broken resize removes look exactly like a CSS regression, so check
  `documentElement.clientHeight` against the requested height before
  debugging the stylesheet. What breaks is the first `setViewportSize` call,
  not the first change of size: a call repeating the current size absorbs
  the bug, and a first call growing one pixel lands (both measured in the
  1.64.0 image; the threshold in between was not). So the helper requests
  one pixel short of the target first, and the target is never that call.
- No Playwright project reproduces a phone browser's box model: the `webkit`
  and `Mobile Safari` projects both run the desktop WebKit build, which
  differs from iOS Safari. When a bug is engine-specific and no headless
  browser reproduces it, guard the invariant the fix establishes rather than
  the broken rendering. The iPhone controls-row overflow became testable
  everywhere once the fix made spacing stylesheet-declared:
  `sortControlSpacing.spec.ts`
  asserts each control wrapper is exactly as wide as its visible button and
  each rendered gap equals the computed `column-gap`, which fails in every
  engine if any hidden box returns. Guard the cause, not the symptom.
- The controls row and the six cards below it are within 3-4% of each other in
  both modes (measured max-content width of the row versus the hand: 356 vs
  368 portrait, 392 vs 410 landscape at phone sizes). That is the whole
  tolerance for cross-engine font and box metrics, so any width the stylesheet
  does not intend overflows the viewport in stacked mode and widens the
  `min-content` left column past the cards in side-by-side mode, stranding
  dead space before the analysis table. Measure the row's max-content width
  (clone it with `width: max-content`) before adding anything to it.
- The suite locates the analysis with a bare `page.getByRole("table")` in
  **six** places, so a second visible table anywhere puts the whole suite
  into strict-mode violation rather than only the spec that added it. At the
  time of writing: `renderThenSelectTwoDiscards.ts`'s `waitForAnalysis`,
  which nearly every spec calls, `index.spec.ts`, `discardTally.spec.ts`,
  and three separate sites in `practiceDrill.spec.ts`. **Re-derive that list
  with a repo-wide search rather than trusting this one** — an earlier draft
  named two of the six, and scoping only the ones a bullet happens to
  mention leaves the rest silently targeting the wrong table. The Jest specs
  use the same bare locator in three more places; Testing Library has no
  strict mode, so they fail differently, but they drift the same way. Scope
  every site — to the analysis figure, or to an accessible name — as part of
  whatever adds the second table. Do not
  reach for a `div` grid to keep them working:
  `ScoredPossibleKeepDiscardExpandedRow` shows what that costs. It keeps the
  outer `<tr>` and `<td colSpan={5}>` that make it a row of the analysis
  table, so those roles are intact — but the points breakdown **inside** that
  cell is a `div` grid with no row, cell, or column-header roles, so a screen
  reader gets no association between a number and the category heading above
  it. Genuinely tabular data earns a real table; the locators are the part
  that has to change.
- Analysis tables are lazy-loaded. E2E tests that select a complete discard or
  hydrate one from a deep link must wait for `Loading analysis...` to become
  hidden and for the table to become visible before locating a result row;
  relying on the assertion's default timeout creates WebKit races under load.
- eslint's jest rule blocks cover `**/*.test.ts*` and `**/*.stories.ts*` but
  not `tests-e2e/**/*.spec.ts`, so e2e helpers that wrap `expect` need no
  `assertFunctionNames` registration (other rules such as `no-undefined`
  still apply there).
- Playwright wire-format fixture properties use the same `camelcase`
  `properties: "never"` exception as unit tests and stories. Published fields
  such as `means_sha256` retain their schema names; this exception does not
  relax variable or function names.
- To reproduce device font-scaling bugs (e.g. Android Chrome's font-size
  accessibility setting, which scales rem), inject
  `page.addStyleTag({ content: "html { font-size: 28px; }" })` after `goto`
  and assert layout bounds; emulated devices at default font scale will not
  show these overflows.
- Add a visual regression viewport with the exact width, height, and resulting
  aspect ratio that exposed a layout bug. Portrait and phone-landscape
  baselines alone do not cover near-square windows or other breakpoint edges.
- In multi-browser runs under containerized or CI environments, launching
  multiple browser engines concurrently to compile and parse multi-megabyte
  bundle chunks can cause extreme cold-start CPU contention. Without an explicit
  test timeout, the default 30s timeout intermittently aborts initial
  `page.goto` calls (e.g. `has title`). Keep an explicit 60s `timeout` in
  `playwright.config.ts`, keep CI at 2 workers per runner (each standard
  GitHub Actions runner has 4 vCPUs, but 4 workers raised total test time
  1.8x for little gain; see AGENTS.md, CI workflow notes), and point
  `webServer.url`
  at the actual served route rather than a redirect.

**Visual regression updates:**

- `tests-e2e/index.screenshots.spec.ts` is ignored by the Firefox, WebKit, and
  Mobile Safari projects. Keep that file focused on visual baselines; put
  functional guards that need cross-browser coverage in a non-screenshot spec.
- When Playwright snapshot diffs are acceptable:
  - Regenerate screenshots in Docker:
    `npm run docker:build-and-test-all -- -- --update-snapshots`.
  - For a focused update, supply the snapshot mode before a spec filename.
    Playwright's `--update-snapshots` takes an optional mode; without one it
    consumes the filename as that mode and rejects the command:

    ```bash
    npm run docker:update-screenshots -- all \
      tests-e2e/index.screenshots.spec.ts
    ```

  - In PRs, explicitly note the screenshot updates and ensure expected images
    are updated to match the current actuals (these will be human reviewed).
  - `npm run docker:update-screenshots` expands to
    `docker build ... && docker run ... --update-snapshots`. If the build's
    lint/Storybook-coverage step fails, the `&&` short-circuits and the
    baselines are silently NOT rewritten. Confirm the build passed (or that
    `git status` actually shows changed `tests-e2e` images) before assuming the
    regeneration took effect.
  - `maxDiffPixels` (`playwright.config.ts`) is 5. On a CI run at a limit of
    zero (trainer #1047, 2026-12-05), Playwright's comparator counted no
    differing pixels on CI's amd64 for 52 of 60 baselines generated on arm64,
    and 2 and 3 pixels for two more; the other six held outdated content. That
    is one run, not a bound on the noise. One changed digit on the live app
    (2026-12-10, desktop Chromium in the Docker test image, `Mobile Chrome`
    not measured) differed by these pixel counts:

    | change | 393x727 | 1280x720 |
    | ------ | ------: | -------: |
    | 8 to 3 |       6 |       16 |
    | 6 to 5 |      11 |       25 |
    | 1 to 7 |      23 |       58 |
    | 4 to 9 |      37 |      125 |

    A limit of 100 would therefore pass every one of those changes at the phone
    width. Do not raise the limit to make a shot pass without reading its
    diff: at 800, a reworded badge (about 420 pixels) passed CI for ten days.

  - A plain `--update-snapshots` rewrites only baselines that differ beyond
    the limit, so a change at or below it leaves the old image in place with no
    message. At a limit of 800, one regeneration after #986 rewrote four
    landscape cards (883 pixels) and left their four portrait twins (about
    420). A change of no more than the limit can still slip through; assert text
    that matters in the spec, or pass the `all` mode and keep only the images
    you meant to change: on `main` it rewrote 42 of 60 files where the
    comparator found differences in 8.
  - `Modal`'s overlay is translucent (`rgb(0 0 0 / 50%)`), so the dimmed page
    behind the panel shows through the margins. Screenshot the opaque panel
    itself (`getByRole("button", { name: "Close modal" }).locator("..")`),
    not the whole `page`, unless the page behind is part of what is checked;
    prefer that over a per-shot `maxDiffPixels` override. Do **not** chase
    exact CI-matching baselines by regenerating under qemu
    (`--platform linux/amd64`): its rendering is a third variant matching
    neither arm64 nor CI's amd64, and the emulated browser is too
    slow/flaky for the interaction tests. Generate baselines natively on
    arm64 and let the threshold absorb the delta.
  - A sandbox whose rendering doesn't match CI's needs pixel comparison switched
    off rather than tuned. Confirm the mismatch first by running a known-good
    baseline and checking the diff, rather than assuming every cloud session has
    it — then run e2e there with the pixel comparison off, inside the test
    image:

    ```bash
    docker run --rm --env CI=true cribbage-trainer-integration-tests \
      npx playwright test --ignore-snapshots
    ```

    `CI=true` matters here, not only for parity with `docker:run-e2e-only`:
    without it `playwright.config.ts` sets `forbidOnly` to `false`, so a stray
    `test.only` left in a spec silently runs just that one test and still
    exits 0. Confirmed by leaving one in place and running both ways: without
    `CI=true` it reports `1 passed`, exit 0; with `CI=true` it fails immediately
    on the `.only` itself, exit 1. That is worse paired with the advice two
    paragraphs down to judge a run by its exit code rather than its count: an
    ad hoc run has no stable expected total to compare `1 passed` against, so
    a suspiciously small count does not register as wrong either.

    Prefer `--grep <pattern>` over editing `.only` into a spec for a focused run
    here in the first place, rather than relying on `CI=true` to catch a
    leftover one. Unlike Jest's `plugin:jest/all` (`jest/no-focused-tests`), no
    lint rule covers `tests-e2e/**/*.spec.ts`, so a committed `.only` is
    invisible to lint and caught only once a `CI=true` run actually executes it.
    `--grep` never touches the file, so there is nothing to forget or leave
    behind.

    That exits 0 with all 167 tests passing; comparing the pixels instead exits
    1, with 29 of them failing on screenshot diffs and 138 passing. Those counts
    are as of writing and drift as specs are added, so judge the run by its exit
    code rather than by the totals.

  - Be exact about what `--ignore-snapshots` leaves running, because it is less
    than it looks. Each spec's setup still executes — `goto`, the clicks, and
    the waits inside `renderThenSelectTwoDiscards` — so a break there still
    fails the run. But `toHaveScreenshot` returns before it resolves its
    locator, waits for visual stability, or captures anything, so whatever is
    reached only through that call goes unexercised: the `modalPanel` locator in
    `index.screenshots.spec.ts` is never resolved, leaving that test covering
    just the `goto` and the "Enter cards" click. Confirmed by pointing
    `toHaveScreenshot` at a locator matching nothing, which fails on the missing
    element normally and passes under `--ignore-snapshots`. Read a green run
    under this workaround as evidence about the interactions, not about the
    assertions those shots stand in for; CI adjudicates the pixels against
    baselines it matches.

  - `--ignore-snapshots` makes a **new** screenshot shot pass vacuously: with no
    baseline written and no comparison run, a visual guard added this way goes
    green while proving nothing. Landing it does not validate it either. Without
    a committed baseline Playwright's default `missing` mode writes the actual
    image and fails, so that run reports the absent baseline rather than any
    comparison — a new shot run without `--update-snapshots` fails with "A
    snapshot doesn't exist at ..., writing actual." The guard is proven only
    once a baseline generated where baselines are owned has been reviewed,
    committed, and compared by a later run, so author new visual cases there
    rather than under this workaround. Add them to `index.screenshots.spec.ts`
    too: its snapshots directory is the only one the `docker:` scripts mount
    back, so a new spec file's generated baseline is written inside the
    container and lost.

  - Do not raise `maxDiffPixels` to make a mismatched sandbox's pixels pass, and
    do not regenerate baselines there: doing so also raises it above the size of
    real regressions, so it stops catching them, and a baseline generated there
    encodes that sandbox's own rendering rather than CI's, so CI would reject
    it. Measure your own sandbox's noise floor before assuming this applies —
    see your harness's own environment notes (for Claude Code on the web,
    `CLAUDE.md`'s Cloud sessions section) for numbers measured on a specific
    host, since they do not transfer to a different one.
- **A guard that scrolls must scroll the thing the bug moves, or it proves
  nothing.** Two versions of the same guard went inert on #793 in the same
  way. Asserting a chip's box after `scrollIntoViewIfNeeded` passed against a
  deliberately broken build in all five projects, because that call scrolls
  the document too, so an overflowing row satisfies it. Then a modal guard
  that scrolled only the panel's descendants passed against a build where the
  panel itself was the scroll container — the exact bug it existed to catch —
  because nothing moved. Both were caught only by negative-checking, and both
  were fixed by scrolling the element under suspicion explicitly: the row's
  own container, or `[panel, ...panel.querySelectorAll("div")]`. The sabotage
  then fails loudly, the modal one reporting the close button at y = -194
  where it should sit at 33. The wider rule: assert the box that moved, and
  make sure your scroll step could actually move it.
- **A `toBeHidden` on lazily loaded content is satisfied by the race, not by
  the code you are testing.** The drill's "withholds the analysis" guard
  asserted `getByRole("table")` hidden before either discard card was
  selected, so an incomplete discard hid it and the test passed against a
  build with the withholding clause deleted. Moving the assertion into the
  window after both selections was **still** not enough: the analysis is
  lazily loaded, so it is equally absent while its chunk resolves, and the
  sabotaged build passed in four of five projects — firefox alone failed,
  was retried, and reported `1 flaky` with an exit code of 0, which reads as
  a pass. Render the thing once by a route that is supposed to show it —
  here, completing a discard on the board hand — before asserting it is
  absent anywhere else. That loads the chunk and proves on the same page
  that the content renders, so the later absence has one explanation left.
  Sabotage until **every** project fails: a single-project failure among
  passes is the signature of a race, not of a guard.
- **"Best choice" is no longer a decision counter.** Since #774 a decision
  recorded as within simulation noise leaves both sides of that ratio while
  its record is retained, and a random deal's discard can be one, so a spec
  that reads the ratio to count decisions flakes at the rate such deals
  occur. `discardTally.spec.ts`
  refuses the sidecar chunks with `blockUncertaintySidecars`, so no
  admission settles as `sampling-noise-v1`: an optimal discard settles as
  `exact-v1` and any other as `exact-fallback-v1`. A spec that wants the noise
  verdict seeds a `recordedAdmission` instead: the tally reads what was
  recorded and never re-judges a stored hand, so a seeded hand's verdict
  under today's tables says nothing about how it is counted.
- `expectChipsFullyVisible` in `mistakeQueueLayout.spec.ts` is the shape to copy
  for chip rows: it asserts each chip is whole inside its group and the group
  inside the viewport, and says nothing about how many rows that takes. An
  earlier version asserted a single row, which a `nowrap` + `overflow-x: auto`
  strip satisfied while cropping a label — the row assertion was what the
  cropping mechanism existed to satisfy.

- **Blocked site data takes the full browser to reproduce.** Chromium's
  "block site data" preference makes `window.localStorage` itself throw, but
  the default headless shell ignores it and runs on ordinary storage.
  `blockedStorage.spec.ts` launches `channel: "chromium"` and first asserts
  that the read throws.
- Normalize ancestor scroll positions before paired layout measurements.
  Trial clicks can scroll the outer layout even when the measured panel has
  `scrollTop === 0`, changing how many analysis rows fit in the viewport
  without changing the table's scroll-area height.
