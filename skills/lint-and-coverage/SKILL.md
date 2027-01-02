---
name: lint-and-coverage
description: Use when lint, `tsc`, jscpd, cspell, ESLint or a coverage threshold fails, and before writing new tests, components or CSS modules.
---

# Lint gauntlet and coverage gates

Moved word for word from `AGENTS.md`. Where this text says "this file", "above"
or "below", it means `AGENTS.md` and this skill together. The rules that bind
every pull request stayed in `AGENTS.md`.

## Lint gauntlet interplay (agent checklist)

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
- Storybook coverage (`vite.config.mjs` `test.coverage.thresholds`) is a
  gate separate from Jest's 100%. A hook or helper covered only by Jest drags
  the browser-mode aggregate below threshold; the fix is a story that drives
  the feature end to end — a `Trainer` story whose `play` seeds `localStorage`
  and clicks through the flow lifted `usePracticeDrill` 45%→80% and
  `practiceLedger` 19%→80%. Retune the numbers only from a Docker
  `storybook:test:coverage` run, never the local one.
