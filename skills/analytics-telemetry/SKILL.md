---
name: analytics-telemetry
description: Use before touching analytics consent, `gtag`, or trainer telemetry — `loadGoogleAnalytics`, `trackEvent`, `useDiscardTelemetry`, the consent-gated event contract, and the e2e guards that keep it honest.
compatibility: Requires a VITE_GOOGLE_ANALYTICS_MEASUREMENT_ID for end-to-end verification.
---

# Google Analytics interaction events (issue #250)

**Description:** The consent-mode contract, the per-hand telemetry
bookkeeping that GA4 cannot reconstruct after the fact, and the two
load-bearing halves of the e2e setup that make "nothing was sent" assertions
mean anything.

Before creating, changing, querying, or auditing the GA4 BigQuery export, read
[`references/bigquery-export.md`](references/bigquery-export.md). It is the
operator runbook and decision record for region, retention, costs, ownership,
failure detection, and verification SQL; those console-only outcomes must never
be inferred from repository changes.

**Learnings:**

- "Works with analytics consent declined" answers only whether a feature
  depends on telemetry: the feature must keep working when collection is off.
  It says nothing about whether consented usage should be measured. State the
  dependency requirement first and make the measurement decision separately,
  or the second question silently inherits the first answer. #28, #719, and
  #19 each used the consent-declined criterion as their only analytics mention
  and shipped without a recorded measurement decision.
- `src/ui/loadGoogleAnalytics.ts` implements basic consent mode. Unanswered or
  declined consent must leave `dataLayer` undefined, inject no Google script,
  and send no Google request. Only accepted consent may initialize the tag; it
  queues denied defaults for analytics storage and all advertising consent
  types, grants analytics storage only, then queues `js` and the sanitized
  `config`. `src/ui/trackEvent.ts` remains the only path to
  `gtag("event", …)` and independently gates trainer events on
  `consented === true`. It also converts camelCase parameter keys to snake_case,
  keeping call sites clean under the `camelcase` lint rule. `src/ui/gtag.ts`
  pushes `arguments` objects — Google's tag silently ignores plain arrays.
- `src/ui-react/useDiscardTelemetry.ts` stamps the per-hand `deal_nonce`,
  1-based `analysis_index`, `is_first_analysis`, and `source`
  (`interactive`/`deeplink`/`history`) at emit time; GA4 cannot reconstruct
  "first analysis exposure per hand" after the fact, and #665's EV-loss metric
  keys off `is_first_analysis`. That flag means the _first exposure of this
  hand's ranked answers was this interactive one_ (`source === "interactive"`
  and no analysis of this hand has rendered yet), not merely the first
  interactive exposure: a deep link, a history hydration, or a selection made
  before consent all reveal the full answer key once they render, so any
  analysis after one of those is informed and must never be counted as first
  instinct. `analysis_shown` fires
  immediately when a complete discard exposes the answer, and
  `analysis_unshown` fires immediately when the panel closes; delaying either
  event would let an answer-influenced choice look unaided.
  `card_selected`/`card_unselected` (keep-toggle semantics: un-keeping selects
  for discard) are also immediate.
- What ends first-instinct status is an analysis the user could actually
  see, not one that was emitted. `analysis_shown` fires the moment a complete
  discard exists — deliberately, since delaying it would let an
  answer-influenced choice look unaided — but `ScoredPossibleKeepDiscards`
  reports through `onAnalysisRendered` only once ranked results are on
  screen, and the flag reads `source === "interactive" && !hasRenderedAnalysis`
  (#687). An exposure stuck on `Loading analysis...` or ending in
  `Failed to load analysis.` therefore leaves the next discard unaided, which
  is what it was. Ordering is what makes this safe: an exposure is emitted
  synchronously in the interaction handler while the reveal arrives from an
  effect after commit, so the exposure that causes a render is always stamped
  before that render can consume the flag.
- A consequence to carry into any consumer: more than one `analysis_shown` per
  hand can now be `is_first_analysis: true`, because a hand whose answers
  never rendered can hold several genuinely unaided discards. The flag means
  _this decision was unaided_, not _this is the one row per hand_. Take the
  lowest `analysis_index` among true rows for a `deal_nonce` when one row per
  hand is wanted.
- The measurement rule those flags exist to serve, agreed for #19/#719/#665:
  score the **first complete discard per hand, and only that**. Analysis
  fires only once two cards are committed, so with auto-analyze the first
  choice is already made before any ranked answer for that hand is visible —
  uncontaminated by construction, which is why measuring discard quality does
  not depend on #14 (opt-in deferred analysis). Exclude, or segment
  separately, any later discard on the same hand, any hand whose answers were
  revealed before the user chose at all (deep link, history hydration), and
  any seeded hand. The denominator is _hands chosen unaided_, not _hands
  seen_, so counted hands lag played hands for anyone who deep links or
  replays — surface that wherever the count is shown. Local statistics
  (#24/#19/#719) need the same rule against browser storage, since they must
  work with analytics declined: share this logic rather than duplicating it,
  because jscpd runs at 0%.
- **One screen can be two hands, and the shared reporting path has to carry
  both.** `useAnalysisReporting` fans one `onAnalysisRendered` out to
  telemetry and to the local tally, and since #767/#808 a practice drill can
  put a suit-relabeled stand-in for a stored mistake on the board. So
  `useDiscardTally` keeps the **board key** — the cards on screen, which is
  what `reportHandOrigin` filed provenance under and what therefore decides
  `isPractice` — apart from the **decision key**, derived by inverting that
  relabeling, which is what the stored record is keyed by. Deriving both from
  the physical `dealtCards` is #809: a committed drill attempt escaped
  `recordDiscardDecision`'s idempotency and appended a row naming six cards
  nobody was dealt. One row per distinct relabeling, not one per attempt —
  `suitPermutationForView` rules out the identity and the previous view, not
  every earlier one, so a hand using few suits exhausts its relabelings and
  later views land on a key already recorded, which idempotency absorbs; a
  single-suited hand has only three. Reaching for "one row per attempt" as
  the growth model overstates it, and the correction came from a review round
  rather than from anyone re-reading the generator. When the board is showing
  its own cards the two keys are the same string, which is exactly why
  collapsing them looks harmless.
- That relabeling travels as a **second argument beside** `RenderedAnalysis`,
  never as a field on it, and the placement is the point. `RenderedAnalysis`
  is what `useDiscardTelemetry` consumes on the way to the wire, so keeping a
  card-derived value off that type makes the card-free payload invariant
  structural rather than one more thing `reportDiscardScored` has to get
  right. Forward the full render-report tuple to the tally. Its optional
  table identity, admission, and deadline judgment can be dropped without
  a type error, which loses provenance and changes how pending decisions settle.
- **The practice ledger records drilled hands and nothing else**, because
  `recordPracticeAttempt` has exactly one caller: `usePracticeDrill`. A
  manually entered or seeded-session hand records an `isPractice: true`
  decision with no ledger entry, and no mistake-queue entry either, since
  `buildMistakeQueue` builds from non-practice records. So "a practice row
  matching no stored mistake" is not a safe test for anything — it selects
  precisely the rows `discardDecisionRecord.ts` promises are kept and merely
  excluded from the headline averages. #809 proposed it as the criterion for
  its cleanup sweep and it would have re-landed the fix reverted during
  #808's review; the sweep that shipped keys on being a suit relabeling of a
  ledger entry instead.
- Telemetry bookkeeping advances even while consent withholds transmission,
  because an unsent exposure still informs the next choice. Each tracked
  exposure therefore records whether it actually reached Google Analytics, and
  `analysis_unshown` is emitted only for an exposure whose `analysis_shown`
  was sent. Without that pairing, accepting consent mid-hand ships an
  `analysis_unshown` for an analysis GA4 never saw begin, and unshown counts
  exceed shown ones. The resulting index gap (the first transmitted
  `analysis_shown` of such a hand starts at 2) is intentional and honest: it
  records that an earlier exposure happened without transmitting anything
  about the pre-consent interaction itself.
- The identifier resets on any hand replacement. Consent-gated `hand_started`
  records each new telemetry scope, including the initial hand, with its
  `initial`/`deal`/`manual`/`deeplink`/`history`/`drill` source. A grant
  after the hand appears can open its scope at that point. Drill scopes also
  require training consent. A fresh deal has its own scope, including when
  the player exits a drill to a fresh hand. `deal_clicked` is emitted
  **after** the `hand_started` it belongs to: the event that opens a hand
  scope should be the first one carrying that scope's identifier, so "first
  event per hand" is a question about the data rather than about which call
  site ran first (#689). Payloads stay card-free: counts, indices, source,
  provenance, and the identifier only. The one exception is the staged
  `discardCards` measurement, below.
- `discardCards` sends the dealt six and discarded two on `discard_scored`,
  only for an unaided, unseeded `initial` or `deal` hand. It is a separate
  opt-in: bulk grants skip it, so only `storeMeasurementAccepted` grants it,
  only while analytics is on, and turning analytics off forgets it. It also
  needs a policy answer at least as new as itself, so the release must record
  the card tick after the banner answer.
  Its release needs its own unchecked control and a way to withdraw it, in the
  banner and Analytics Settings, plus policy text that drops every card-free
  promise it breaks. Keep the card values out of GA4 custom dimensions; query
  them in BigQuery.
- `TrainerEventParams` is keyed by event name, so each event carries exactly
  its own parameters and `TrainerEventName` is `keyof` that map — a new event
  cannot be declared without declaring what it sends (#688). This is what
  makes `hand_started` with an `AnalysisSource`, or `analysis_shown` with a
  `HandStartSource`, a type error rather than merely wrong; both type-checked
  before. The name and its parameters travel as one correlated tuple
  (`TrainerEvent`), not as a generic pair: a generic infers the name as the
  whole union whenever a caller holds a widened `TrainerEventName`, which
  re-admits exactly the mismatch this prevents (Codex caught that on #731).
  The tuple is `readonly`, or a forwarder could assign a different name to
  index 0 and pass the pair on; and `trackEvent` takes the tuple apart inside
  its body rather than naming the parts as parameters, since naming them
  widens the pair back into independent types. Consumers forward the tuple
  rather than re-declaring a name and a payload; the hook's `emit` takes it as
  a rest parameter.
- Each payload also bans the parameters its event does not carry, as optional
  `never` fields derived from the union of every parameter key. Structural
  typing alone would let a larger payload stand in for a smaller one — an
  `analysis_shown` payload satisfies `deal_clicked`, and `Object.entries`
  would forward the surplus fields to Google Analytics — and an excess-property
  check does not catch it, because that only applies to fresh object literals
  and not to a payload held in a variable (Codex again, on #731).
- No type survives a payload built from a widened source — a spread of
  `Record<string, unknown>`, an `Object.assign`, a cast — so `trackEvent`
  also filters at runtime to the parameters its event declares. That list
  lives as correlated entries rather than an object keyed by event name,
  because those names are snake_case and would each need a `camelcase`
  exemption as literal keys, and it is applied by filtering rather than
  lookup so a name with no entry sends nothing instead of leaving a branch
  that can never run under the 100% coverage gate. The card-free payload
  invariant is now enforced, not merely declared. An event missing from that
  list would silently send nothing, so a type assertion makes its absence a
  compile error, and the spec proves its own payload table covers every event
  by comparing against the exported list rather than a second hand-written
  one.
- A consequence in the specs: `toHaveBeenLastCalledWith` cannot take an event
  name held in a variable any more, because its typed arguments cannot satisfy
  a correlated tuple. Compare the recorded call instead
  (`expect(trackEvent.mock.calls.at(-1)).toStrictEqual([...])`), and type a
  helper that covers only some events with the narrow union it means, such as
  `CardToggleEventName`. Both are the contract working: a helper claiming any
  event name can carry a discard count is claiming something untrue.
- `deal_nonce` is a `crypto.randomUUID()` value and identifies one telemetry
  hand **globally**, not merely within a browser session, so warehouse
  analysis may key on it across sessions and devices. The parameter name
  predates that contract and is kept for schema continuity. `randomUUID` is
  secure-context only, which every context this app runs in satisfies (HTTPS
  Pages, `localhost` dev and preview, jsdom's `http://localhost/`), so there
  is deliberately no fallback branch. **The reason is the key space, not the
  coverage gate.** An earlier version of this bullet said a fallback branch
  "would be unreachable in production under the 100% branch-coverage gate",
  which is the wrong defense of the right conclusion: coverage is measured by
  tests rather than by production, and this repository already stubs globals
  in exactly that shape (`jest.spyOn(window.history, "pushState")` in
  `TrainerUrlState.test.tsx`, restored in a `finally`), so a test could always
  have covered that branch. The argument that does hold is the one above — a
  substitute value would enter a key space warehouse analysis may join on,
  carrying none of the global-uniqueness guarantee the schema assumes, and no
  consumer downstream could tell the two apart. A fallback would also need
  randomness from somewhere, and the injected `generateRandomNumber` is fenced
  off by the seed contract in `AGENTS.md`, so it is a seed-contract hazard as
  well as a schema one. Failing loudly in a context the app is not served from
  beats emitting quietly wrong analytics from it.
- Serving the app from a plain-`http` LAN address therefore white-screens it,
  and there are two ways round that rather than one. A PR preview remains the
  answer whenever the origin itself matters — a trusted certificate, the
  production base path, or origin-scoped consent. For iterating on a visual
  change against a phone, `npm run start:https` serves the dev server over TLS
  on the LAN, which makes the origin a secure context and costs one
  certificate warning per device instead of a deploy per look; README, "Reach
  the dev server from a phone", has the steps. Measured on #819 at one LAN
  address with the same build: over HTTPS `isSecureContext` was `true`,
  `crypto.randomUUID` resolved, and the trainer rendered with a clean console;
  over plain `http` it was `false`, `randomUUID` was `undefined`, and the page
  threw `crypto.randomUUID is not a function` and rendered nothing.
- `generated_from_seed` marks hands a seeded session generated, because a
  seeded sequence can be replayed or memorized and its decisions would bias
  population skill statistics. The rule: a hand is seed-derived when the
  session was opened with a non-empty `seed` **and** the injected generator
  produced its cards — the initial hand when the URL carried no `hand`, and
  every Deal afterwards. A deep-linked or manually entered hand is not, even
  while the URL still carries `seed`; neither disturbs the generator, so the
  next Deal is seed-derived again. Derive it from the hand's lifecycle, never
  from the URL at emit time. The seed value itself never reaches this layer:
  `isSeededSession` in `randomNumberGenerator.ts` defines what counts as a
  seed for both the generator and telemetry, and only that boolean is passed
  in.
- Cards are not an identity for a hand. A seeded deal and a later hand-entry
  of the same six cards are two hands under one key, so anything keyed by
  cards answers one of them wrongly — both a card-keyed provenance record and
  the "same hand, keep the identifier" fast path in
  `reportHistoryNavigation`. `Trainer` therefore stamps the hook's
  `currentHandScope()` — `{ generatedFromSeed, handId, isDrill? }`, with
  the hand's `deal_nonce` as `handId` — into `history.state` beside
  `previousUrl` on every push and replace. The `popstate` handler hands that
  record back to `reportHistoryNavigation`. A restore continues the current
  hand only when the entry names it (`entry.handId === state.dealNonce`).
  Otherwise it starts a new scope carrying the entry's own provenance.
- Codex caught both halves of this on PR #728, one per review round: first
  the card-keyed provenance record, then the card-keyed fast path, which
  attributed a restored seeded hand to the manual scope that had replaced it.
  Reaching either takes only a normal workflow — retyping the hand you just
  played is what the Enter cards dialog is for, and
  `isUnchangedEnteredHand` only no-ops that when the role matches and nothing
  is discarded. Do not reintroduce a cards comparison in either place.
- The local tally has no hand identity of its own: it reads telemetry's
  `currentHandScope().handId`, and only **after** telemetry has handled the
  transition. A cross-hand restore makes telemetry mint a fresh scope, which
  `Trainer` then stamps over the restored entry, so the entry's own `handId`
  names nothing a later Back can return. #874 took five review rounds on
  one family of bug — a per-hand counter or copy of the identity kept inside
  `useDiscardTally` that drifted from telemetry's, each drift re-capturing a
  later sort order as the one a discard was decided under. The fix that ended
  it keyed the capture on telemetry's `handId` prop directly. Before adding
  any per-occurrence state to the tally, key it on that prop rather than
  tracking occurrences in the tally.
- **A key comparison cannot see a restore that changes nothing the key
  holds.** Withdraw a completed discard, redo it under another sort, then
  press Back: history jumps straight from one completed board to the other,
  same hand id, role, cards and discard, with no incomplete render between.
  A capture guarded only by "has the key changed" kept the redo's sort while
  the screen showed the restored one. Back across two re-sorts of one
  completion looks identical to the tally — same key, complete before and
  after — yet must record the completion's order rather than the one the
  restore shows, so no rule inside the tally fits both. Only the
  history entry knows which shape it is: `Trainer` writes the tally's
  capture onto every entry as `completionSortOrder` (the sort URL spelling,
  or null), a re-sort's entry is written while the capture still holds its
  completion's order, and `reportHandRestored` re-seeds the capture from
  the restored entry's value. An entry without one — written by an earlier
  build — falls back to the order the restore shows. The merge path needs
  nothing extra: its `history.back()` popstate reports no restore, and the
  replace that follows rewrites the covered entry with the redo's capture.
  A tag naming only the entry's kind would not have been enough: Back onto
  a re-sort's entry after a later redo would then keep the redo's order.
- An entry written before this document loaded records nothing, and a seeded
  session then assumes its own seed rather than guessing unseeded, which can
  only over-exclude from population statistics. Never invert that default.
  Why any of this matters: Back can land on a zero-discard state whose next
  complete discard is stamped `analysis_index` 1 with source `interactive` —
  `is_first_analysis` true — so a restored hand can still enter the
  first-instinct population and must carry its true provenance.
- Filtering contract for #665: population performance statistics take only
  rows with `is_first_analysis` true, `generated_from_seed` false, **and**
  `hand_start_source` in `initial`/`deal`. Seeded, deep-linked, manual,
  history-restored, and consented drill hands are kept only as separately
  segmented data.
  The first two conditions alone do not express that: a typed-in hand reaches
  its first discard unaided, unseeded, and interactive, so it is
  indistinguishable from a dealt one on those two flags — which is why
  `discard_scored` carries the hand's own provenance and why an
  `analysis_shown` row can only be segmented by joining `hand_started` on
  `deal_nonce` (Codex, on #732).
- GA4 BigQuery export stores a numeric parameter in `int_value` when its value
  is a whole number and in `double_value` otherwise. Every warehouse numeric
  read, after `UNNEST(event_params) AS param`, must use
  `COALESCE(param.value.double_value, CAST(param.value.int_value AS FLOAT64))`.
  Reading only `double_value` silently removes every zero-loss optimal discard,
  the largest single decision-quality group, as well as integer schema
  versions.
- The Google tag sends the trainer's JavaScript boolean event parameters into
  BigQuery as `string_value` values such as `true` and `false`. Parse them with
  `SAFE_CAST(param.value.string_value AS BOOL)`. A warehouse query that also
  tolerates numeric historical data may fall back to the numeric coalesce
  above, but it must try the string slot first.
- `deal_nonce` belongs in BigQuery joins but never in GA4 custom definitions.
  Its per-hand UUID cardinality would immediately exceed dimension guidance and
  collapse GA4 reports into `(other)` rows.
- A repository runbook does not prove the export exists. A production operator
  must record the link, expiration, budget, query safeguards, first daily-table
  result, owner, and a negative-checked missing-table alert. GA4 cannot
  re-export data missed while billing or the link is unavailable, so detecting
  a gap is part of the data contract rather than optional operations work.
- Telemetry must not consume the injected seeded generator for identifiers or
  anything else, or seeded deep links would deal different hands. The hook
  has no access to it, and a `Trainer` test pins the generator to exactly six
  card draws plus one crib-role draw per render.
- `discard_scored` (#665) is the decision-quality event, and it is emitted
  when the ranked answers reach the screen rather than when the second card
  is committed: nothing has scored the discard before the vendored tables
  load, so the event is named for what just happened. It carries the crib
  role, the expected net points the choice gave up against the best-scoring
  option, whether it was optimal, an explicit `schema_version`, and the same
  `deal_nonce`, `analysis_index`, `is_first_analysis`, `generated_from_seed`,
  `hand_start_source`, and `source` that
  `analysis_shown` carries. The bookkeeping is repeated rather than joined
  because the filtering contract above has to be applicable to a single row,
  and #683's export does not exist yet to join against.
- The optional `sort_order` (#867) is the sort visible at discard completion,
  using `deal-order`, `ascending`, or `descending` from the URL serializer.
  `useDiscardTelemetry` captures the consented order when the exposure opens.
  A later re-sort or same-discard Back can change the board and the tally's
  capture while the score still belongs to the original exposure. History
  entries carry the stamp for their own completed order. A restore without a
  grant withholds the field even when it keeps an already-open exposure.
  On reload, a completed entry with a `handScope` identifies a prior decision.
  Reload and Back both use the order and grant stored on that entry. An entry
  from before sort capture has no grant. A fresh complete deep link captures
  its initial visible order. Capture and send both check the stored sort-order
  grant alongside the document's choice, so a withdrawal visible in shared
  storage stops collection of this field in an already-open document. The
  #869 policy release must register
  `sort_order` as a GA4 event-scoped custom dimension before reporting on it.
- `analysis_sorted` (#963) records a header activation with the resulting
  `analysis_sort`, `analysis_order`, and the current `deal_nonce`. Report from
  the handler that computes the new direction. Watching sort state would
  also count deep links and Back or Forward restores as player choices. Reuse
  the URL column serializer and send the direction explicitly, since the URL
  omits the default `descending` order. At send time the whole event requires
  both the document's `analysisSort` grant and the grant in shared storage.
  A newer preview can write to the same storage as production. The running
  build still filters those stored grants against its own policy version,
  so an older build can withhold the event. Register `analysis_sort` and
  `analysis_order` as GA4 event-scoped custom dimensions with the #869 policy
  release, and disclose both as choices made in the trainer.
- For measurements with the same policy date, test each grant in
  isolation at the sender and through the consent store. Accepting or
  declining the whole update changes both sort grants together, so swapping
  them can pass those tests even with full branch coverage. At the current
  policy version, use `storeMeasurementAccepted` to grant one after declining
  the update and verify which event reaches the data layer.
- The loss is measured at full precision, not at the two decimals the
  trainer displays, because `is_optimal` has to mean the model's top choice
  for "played the top choice N% of the time" to be true. A choice trailing by
  0.004 draws the same 8.00 on screen and is not optimal. Rounding is only
  the six-decimal clearing of floating-point residue, which is far below
  anything the vendored tables distinguish and far above the noise of summing
  fifty-odd terms — so two options the model scores equally still count as a
  tie, and picking either is optimal play. An earlier version compared at
  display precision, and its story is worth keeping: Codex first caught that
  rounding the _difference_ rather than each score was wrong in both
  directions, then Mark pointed out that display precision was the wrong
  question entirely for a flag that feeds a headline percentage. A
  rule change here changes what "optimal" means in every row already
  collected, so it is a schema change rather than a tweak.
- The loss ships as a **number**, not as bands. #665 specified bucket
  boundaries (0 / 0–0.5 / 0.5–1 / 1–2 / 2+) and they were built and then
  removed deliberately: a stored band is a boundary guess baked into every
  row, while the number lets any banding be cut at query time from data that
  exists. Bands alone would also have left the mean impossible to estimate,
  because the top one is open-ended, and would have collapsed percentile
  resolution to roughly two populated bands for a competent player — which
  is what #666 needs most. `is_optimal` is the one band kept, because the
  point mass at
  zero is the headline and a boolean cannot drift. Register the number in
  GA4 as a **metric**, never a dimension: ~1500 distinct values is the
  cardinality problem the issue worried about, and the same goes double for
  `deal_nonce`, which must never become a custom dimension.
- `src/analysis/discardQuality.ts` finds the chosen option by its **discard**
  (both of its cards un-kept), never by its keep. Not because a discard
  identifies an option better — for a completed discard the two are a
  bijection, so either would do. The reason is what each asks of a _partial_
  selection. Both are subset tests pointing opposite ways: this one asks
  whether a candidate's two cards are among those the user has un-kept, where
  a keep test would ask whether its four are among those still kept. Enumerate
  the fifteen candidates and the keep test matches 15, then 5, then 1 as the
  user selects 0, 1 and 2 cards, while the discard test matches 0, then 0,
  then 1. So a keep test hands `find` the first of many matches at every
  incomplete state, reporting as the user's own an option nobody chose. Which
  one depends on the caller's ordering, which this module deliberately does
  not assume — it takes the best score with `Math.max` rather than trusting
  position — though the trainer does pass them in net-score order, so there
  it would be the top-ranked option. The rule to carry, and the condition
  that carries it: this direction fails closed only because every candidate
  discard is exactly two cards and an incomplete selection holds fewer, so a
  complete candidate cannot be a subset of an incomplete state. Mix in
  one-card candidates and it matches one option at a single selection, where
  the uniform set matched none. So prefer the direction demanding positive
  evidence of the choice where candidates are equal-sized and every
  incomplete state is strictly smaller than one, and test completeness
  explicitly where they are not. It is a shared module because #19/#24 must
  agree with analytics about what a decision cost.
- For startup event tests, mount with no `window.dataLayer` and let the real
  loader create it under stored consent. Seeding an empty array masked a
  dropped `tally_shown` for returning players. The tally child reported
  before the parent initialized analytics in a passive effect.
- The hook's latest-value ref is synced in a **layout** effect, not a
  passive one. Its reader that matters is a child's passive effect —
  `ScoredPossibleKeepDiscards` reports itself rendered from one — and child
  passive effects run before the parent's, so a passive sync hands that
  reader the previous render's consent. That is exactly a withdrawal
  committed alongside the analysis whose tables had just finished loading,
  and it silently defeated the live consent check the round before (Codex,
  on #732). The guard is a harness whose single click flips consent and
  re-runs a child's effect in one commit; a single-component test cannot
  catch this, because layout effects always precede passive ones within a
  component.
- A score is sent only when the decision-quality consent stamped on its
  exposure **and** the answer standing when it arrives both allow it. The
  stamp is a floor and the current answer a ceiling: a grant given after the
  decision cannot reach back to it, and a withdrawal takes effect at once.
  The second half matters because disabling analytics cannot unload the
  Google runtime already on the page — only the reload it triggers does — so
  a score rendered before that reload commits would otherwise still
  transmit, leaving reload timing as the only thing preventing it (Codex, on
  #732, one round after the stamp itself). The
  decision was made under the answer that stood at the time, and consent is
  not retroactive: accepting while the tables are still loading must not
  transmit the discard chosen before it. Reading it late also made collection
  depend on load timing — a cached table sends nothing, a slow one sends —
  and could ship a score for an exposure Google Analytics never saw begin,
  which is the pairing `analysis_unshown` already keeps (Codex, on #732).
  The stamp subsumes that pairing: decision-quality consent implies analytics
  consent, so a stamped-true exposure always had its `analysis_shown` sent.
- The score is attributed to the exposure that revealed it — its
  `analysis_index`, `is_first_analysis`, and `source` all come from the stored
  exposure, never from state read at render time, so the score and the
  `analysis_shown` it belongs to can never disagree. `source` needs stamping
  for the same reason the flag does and was missed at first (Codex, on #732):
  a history move onto the discard already shown keeps the exposure, because
  its discard key is unchanged, while making the hand history-sourced, so a
  score rendered afterwards would have called an interactive exposure a
  history one. Anything else the score reports is fixed for the hand — the
  nonce, the seed provenance, the hand-start source — and cannot drift. One
  exposure scores at most once, however often its results re-render. A score
  reported while no exposure exists is held and emitted when the next one is
  created: on a first render the child's effect runs before the parent's, so a
  deep-linked
  complete discard renders its answers before `reportAnalysisState` has
  opened the exposure. Reporting it from the render callback instead would
  put `analysis_shown` ahead of `hand_started`.
- The Privacy Policy is the basis of the renewed consent, so its list of
  measurements has to match the event's allowlist exactly, in both
  directions. When the loss bands were dropped, the policy kept promising a
  "coarse range" that nothing sent any more, which Codex caught on #732 —
  the paragraph had been reflowed by an earlier wording change, so a
  find-and-replace against the old wrapping silently matched nothing. Diff
  the policy against the allowlist in `trackEvent.ts` whenever either moves,
  and verify a scripted text edit actually landed rather than trusting its
  exit code.
- Consent is versioned by the privacy policy that described the collection
  (`src/ui/analyticsConsent.ts`). The base consent key is deliberately not
  rotated: rotating it discards the answer already given to the narrower
  policy, which is what the #665 criteria rule out. A stored consent that
  predates the current policy keeps sending everything that policy covered
  while the banner asks about the addition alone. The hook combines the
  decision-quality consent stamp with the live decision-quality answer for
  `discard_scored`. When that eligibility check fails, the hook passes
  `consented: false` to `trackEvent`. The sender checks the supplied analytics
  consent and filters separately gated fields such as `sortOrder`.
- A browser that **declined** analytics is asked nothing when the policy
  widens. The addition lives inside analytics, which is already off, so there
  is nothing to disclose and nothing to collect — and an Accept in the update
  banner would silently turn analytics itself back on, under copy that
  promises the current choice is left alone. Only a browser that accepted the
  earlier policy sees the update, and that rule lives in
  `readAnalyticsChoice` rather than in the component, so the flag a caller
  reads is already the question "does this browser owe an answer?" (both
  Codex and Copilot raised the declined-browser case on #732 — Copilot's
  point that a flag meaning merely "the version is stale" invites the wrong
  read is why it moved).
- Each gated measurement is compared against the policy version that
  **introduced** it, never against the latest one. Requiring equality with
  the current version reintroduces the bug the whole mechanism exists to
  prevent, one level down: the next additive policy would stop
  decision-quality collection the moment it shipped, and declining only what
  _that_ policy adds would leave it off for good, discarding an acceptance
  already given (Codex, on #732 — the fifth round). The `decisionQuality`
  entry's `introducedIn` stays frozen. Policy dates are zero-padded ISO dates
  so the grant logic can compare them lexicographically. Each measurement
  has its own frozen date independent of `PRIVACY_POLICY_VERSION`.
- Consent can grant only measurements whose `introducedIn` is at or before
  the policy being answered, whether the user accepts analytics for the
  first time, answers a policy update, or revisits a measurement in Settings.
  `ANALYTICS_RELEASE_DATE` in `src/ui/analyticsRelease.ts` is the day #869
  shipped. It sorts before the separate `discardCards` sentinel. The policy
  and the three added measurements share that constant, and decision time is
  dormant. It is frozen: a later update changes `PRIVACY_POLICY_VERSION`
  independently. A version 2 `discard_scored` can still lack all three new
  fields when only decision quality was accepted.
- A completion records whether decision quality was granted when the discard
  was made, in memory and in `history.state`. A reload or Back scores it only
  if it was. An entry without the flag counts as not granted, and only a URL
  with no history entry at all is a fresh link. A practice retry captures the
  same grant when the choice is committed.
- Check the stored answer date as well as the measurement names. An older
  build can write an older date while leaving newer names in shared storage.
  The #869 preview has the opposite problem. Its placeholder date sorts
  after the ship date. Treat a later preview answer as covering at most
  the August policy, or Decline on release leaves all three additions on.
  A later preview can overwrite the production answer and make the release
  prompt appear again. The shared answer date cannot distinguish that case
  from someone who only answered in a preview.
  Testing only for a name would then send the addition while the prompt is
  still asking about it. Test this by keeping the grants from a full
  acceptance and changing only the answer date to August 22, 2026.
  `storePolicyUpdateChoice` answers additions since the previous answer,
  preserving a prior refusal of decision quality. In Settings, test both
  offers independently. Allowing the additions must leave any earlier refusal
  of decision quality in place, and vice versa.
- The Play entry mounts without Trainer, so `TrainerEntry` initializes the
  tag before its first consented Play report. The reporter checks the live
  named grant before loading. The sender checks it again before queuing the
  event. On return, Trainer uses the same tag loader, whose script check
  keeps initialization to one per document. Test the released path with
  Trainer absent and test the shipped policy with a future grant in storage.
  Returning to Trainer under base consent gives the dormant test a positive
  control for the tag request.
- The opening event has its own UUID because a visit can end before Deal.
  Each Deal mints its try ID before calling the loader so a failed deal can
  still be joined to its start. Carry that ID through policy retries and
  use only started attempts for per-hand joins on `try_id`. Count
  completion when the results commit and report only pegging-engine points.
- A play event for a feature carries only the seat and that try ID, never a
  card or a count. `play_count_tapped` is sent each time a tap shows a
  played card's count, not when a second tap puts it away.
- The hand review sends `play_review_opened` each time it opens, and
  `play_trainer_opened` for each click on its trainer link, including one
  that opens another tab, such as a middle click, but not a right click.
  Both carry only the seat and the try ID, never a card. The trainer the
  link opens then reports its own events as a linked hand.
- Assert the exact completion payload for both player seats, with unequal
  pegging scores and nonzero heels in at least one fixture. A dealer-only
  assertion lets hardcoded seat indexes pass, and zero heels hides leakage
  into the dealer's pegging points.
- Declining the addition must not travel through the dialog's `onChange`.
  That callback is also withdrawal: `onChange(false)` from Analytics
  Settings turns analytics off and reloads the page, whereas declining the
  update has to leave the earlier consent exactly as it was. They are
  separate callbacks for that reason, and the decline is recorded as an
  answer to the current version so the question is not asked again.
- Enabling analytics from Analytics Settings does **not** revive a
  measurement the user declined on its own. "Allow analytics" restores
  analytics as a whole; it discloses nothing about a measurement that was
  refused when it was put to them directly, so granting it there would be the
  same grant-escaping-its-disclosure failure as routing the update's Accept
  through `onChange`. A specific answer outranks a general one until the user
  is asked the specific question again, which the settings panel offers on
  its own button. The completeness cost — a re-enabling user keeps
  `discard_scored` off — is real and is the intended trade: an explicit
  decline is not a gap in the data. Analytics Settings therefore stays **open**
  when analytics is enabled from it, so that offer is visible immediately
  rather than one reopen away. (An earlier draft of this bullet described the
  opposite behavior and outlived the model it belonged to; Codex read it,
  believed it over the code, and filed the code as the defect. Documentation
  drift here reads as a spec, so fix this file in the same commit as the
  behavior.)
- The **policy update** and **settings** each need a phone-landscape guard.
  The first-run test exercises neither state. On #1072 the update disclosure
  pushed its actions below the 390px viewport at a 28px root font in all
  five Playwright projects, with or without a tally. The first-run prompt
  also clipped its actions at the default font size on a seeded link: the
  practice notice takes space that an ordinary deal leaves free. Before
  analysis opens, both prompts use the width of both columns in short
  landscape windows. Keep the seeded and enlarged-font cases in
  `tests-e2e/consentLayout.spec.ts` across all projects.
- Seeding stored consent in an e2e test now means seeding the answered and
  accepted policy versions too (`tests-e2e/renderThenSelectTwoDiscards.ts`).
  Setting only the consent key produces a browser that answered an earlier
  policy, which re-opens the banner — every screenshot baseline would shift
  and the fade-timer race the helper exists to avoid would come back.
- **A consent banner cannot be verified in production from a browser that
  has opened a PR preview.** Every stored consent key is scoped by origin
  alone, and a preview shares production's origin — same host, different
  path — so answering a policy on a preview records that answer for
  production too. On 2026-08-25 the decision-quality update banner appeared
  nowhere across three of Mark's clients minutes after it deployed. Nothing
  was wrong: each had opened #738's preview, which is stacked on #732 and so
  already carried `PRIVACY_POLICY_VERSION` `2026-08-22`, and
  `analyticsPolicyAnswered` read exactly that. Real users, who touch no
  preview, hold no such key and are asked correctly. Check the key before
  believing the banner is broken, and clear only it —
  `localStorage.removeItem("analyticsPolicyAnswered")` — to restore the
  returning-user state without discarding the analytics consent underneath
  it. An installed PWA needs its bundle checked as well, by reading the
  policy's own date on screen, since a stale cache presents identically.
  Whether these keys _should_ be deployment-scoped the way `discardTally` is
  remains open: preview and production report to one GA property, so shared
  consent is arguably correct and only the test procedure needs the caveat.
- The e2e build gets a test measurement ID from `playwright.config.ts`'s
  `webServer.env`, and `tests-e2e/blockGoogleAnalytics.ts` aborts every
  request to the Google hosts. Both halves are load-bearing. Without an ID
  `loadGoogleAnalytics` never loads the tag, so a "nothing was sent"
  assertion passes even when consent gating is completely broken; without the
  blocking, any test that stores consent would send CI traffic to Google.
  `analyticsConsent.spec.ts` therefore also asserts the tag _does_ load after
  Accept, which is what makes its silence assertions meaningful. Negative-check
  any change here by deleting both consent conditions in the loader, the
  caller's and the stored one, and confirming the unanswered and declined tests
  fail.
- Analytics Settings must remain available after the first choice. Withdrawal
  stores `false`, removes visible `_ga*` cookies, and reloads the page so the
  previously loaded Google runtime is gone. Verifying events end to end needs a
  real `VITE_GOOGLE_ANALYTICS_MEASUREMENT_ID`: before consent and after decline,
  verify there is no tag, data layer, Google request, or analytics cookie.
  After accepting, verify the consent update precedes `/g/collect` trainer
  events and an analytics cookie may be created.
- A withdrawal reaches only its own tab's React state (#1054). `trackEvent`
  therefore reads stored consent again at every send, and a tab that loaded
  the tag listens for `storage`, queues `analytics_storage: denied` and
  reloads. The update alone is not enough, because a denied tag still sends
  cookieless pings. The same check runs on `pageshow`, because a page restored
  by Back may never have received the event. The reload is not enough either:
  the closing page sends a last `user_engagement` hit, so both withdrawal
  paths first set `ga-disable-<ID>`. Google documents that flag only for use
  before any `gtag` call. Set late, it stopped the hit in Chromium
  (2026-12-17), so re-measure rather than assume it still does. The listener
  lives with the loader, so it covers every screen and exists only where the
  tag does. The loader reads stored consent too: a withdrawal between the
  first render and the load effect may already have delivered its event, and
  no later one would remove the tag. Both stored-consent reads mask an older
  check of the document's own choice, so a test of that check has to store
  consent first. Test a change with two tabs in real engines: jsdom shares one
  store, so it cannot show how the event travels between them.
- A browser blocking site data throws from `window.localStorage` itself, and
  the first render reads consent. Storage that cannot be read counts as
  analytics declined, with nothing to ask. If saving a withdrawal fails, the
  trainer denies consent in memory and in the loaded tag, clears analytics
  cookies, and tells the player. Removing the old grant needs no extra quota
  and sends the storage event other loaded tabs already handle. Reload after
  this removal, which leaves the next document unanswered. If removal also
  fails, keep the current document and its in-memory withdrawal. Reloading
  would let the surviving grant activate the tag again.
- A policy update answer can fail to save too (#1186), and answering is the
  only way past that prompt to Analytics Settings. The failed prompt keeps
  asking and offers Disable analytics itself. Earlier consent is unchanged
  until the player chooses that.
- Discard fluency (#735) measures visible time from a fresh hand's committed
  render to its first completed selection. It uses the monotonic clock and
  visibility changes, so table loading after selection adds no time. Raw
  milliseconds are kept locally, including zero, with absent time treated
  as unknown. The tally averages only timed authentic decisions. The queue's
  Longest time sort also admits timed best choices for manual drills.
  Accuracy, timing and the practice mastery rule remain independent.
- The time is sent only if the decision-time grant already stood when the hand
  appeared, so a banner accepted mid-hand sends none for that hand (#1073).
  Telemetry stamps this on the hand's state, which is created with the clock.
  It reads storage, not the tab's cached choice, so another tab's earlier
  grant counts. The stamp gates the send alone; the tally keeps the time.
- The optional `decision_active_ms` is dormant in this release: its
  `decisionTime` measurement is dated `9999-12-31`, so no banner discloses it
  and no choice grants it, and it is not sent. The tally keeps the time
  locally. The path stays so a later release can disclose it. When enabled it
  is stamped with its own consent on the same `discard_scored` exposure as
  the loss. Measure unaided, unseeded
  `initial` or `deal` decisions. Capture and send both check the stored timing
  grant alongside the document's choice, including a withdrawal visible
  from another same-origin document. A completed history entry carries the
  duration and its capture-time grant separately. Only the original
  interactive exposure can send the time. A reload starts a new hand ID.
  The population query excludes that deep link, but a raw timing metric
  would count the saved duration twice. Keep it local even if the original
  score never arrived. Back can keep the original exposure when the
  discard matches. Its timer
  still belongs to that exposure and needs the same consented duration on
  the restored entry. Back onto another hand cancels the clock for the hand
  being left. Earlier entries can restore local time without a grant. The
  timing grant must also have been present when the hand appeared.
  Register the field as an event-scoped metric and read it through both
  numeric slots in the warehouse.
- Drill attempts join on the random `practice_nonce` stored with the
  local practice record, with `hand_attempt_index` as the order. The nonce
  comes from browser crypto independently of the cards and the seeded deal
  stream. Keep it out of GA4 custom dimensions. Missing attempt events can
  reflect consent or ledger retention, so a series can have gaps. The local
  hand key and discard remain on the device. Disabling analytics keeps the
  practice record but drops its nonce and times, so a later grant starts a new
  nonce. Only the deployment that loads or changes the answer drops them, so a
  preview and production can differ. Later totals can still include practice
  during the break.
- Grade the attempt through the existing retry path and read the ordinal and
  mastery transition from that write's actual ledger basis. A second storage
  read can describe a different retry, so the writer supplies its own result.
  A record saved before mastery was dated reports no mastery when its counts
  allow an earlier one, since that would not be a first mastery.
  The score always carries the recorded success or failure, and carries exact
  optimality only with discard-quality permission.
  Keep raw commit times separate from recency, which can advance to preserve
  order after clock rollback. Omit elapsed time when either endpoint is
  unknown or the clock moved behind the first attempt. Capture the grant at
  commit, including for a deferred grade, and check it again when sending.
- Report artifact failures from the promise the loader caches. A consumer
  effect may subscribe again to the same failed promise, including when
  the visible verdict begins waiting, and multiple rows can share one
  request. Emit only a fixed artifact category.
- Training events check the mounted document's choice and the current shared
  storage grant. A same-origin grant cannot enable a document whose choice
  predates it, and a same-origin withdrawal takes effect at send time. Test
  the training grant with the other additions declined and with
  each of them accepted on its own.
- The opposite-role loss also needs the training grant captured on its exposure.
  Reload and history restore use the completed entry's grant, so accepting
  later cannot attach the field to an earlier decision. Entries written
  before the training stamp have no capture-time grant. Same-hand Back can
  preserve the exposure while changing its completion. Test both directions
  of a grant mismatch with the same discard and the tables held until Back.
- A queue card starts a drill with the dialog's candidate count before
  filters and pagination. Longest time can include timed best choices. The
  automatic sampler and Draw another still draw from mistakes only, and Draw
  another continues the session without emitting a new drill start.
- Validate persisted practice times and the random nonce before reading the
  ledger. Exercise the validator with an otherwise valid row so an earlier
  field cannot mask a missing check.
- All drill hand events require current training consent in the document and
  shared storage, including card toggles, analysis sorting, and closing an
  earlier analysis. A mid-hand grant opens the scope with `hand_started`
  before further events. A score requires a reported exposure. A restored
  completion also needs the training grant it held at completion to report
  the exposure. Keep counting local exposures so a later grant preserves which
  choices were informed. The `isDrill` history marker belongs to the hand
  occurrence and survives clearing the drill UI on navigation or reload.
  New hands write either `true` or `false`. Older entries without the marker
  require current training consent for every hand event. Keep the marker
  absent on subsequent writes for those hands, since reload and Back cannot
  recover their drill status. A fresh link with no saved hand scope has its
  usual deep-link provenance. Use `drill` for permitted drill events and
  reserve `manual` for typed-in hands. Older exports can contain drill rows
  labeled `manual`. Report installed status from standalone display mode or
  Safari's standalone flag.
- Save `practiceNonce`, `firstAttemptAt`, and `masteredAt` only while shared
  storage holds training consent; the drill itself never reads them. The
  trainer drops saved ones whenever it loads or the answer changes without
  that consent, so a later grant starts a new ID.
