import {
  type DiscardDecisionRecord,
  normalizeStoredRecords,
} from "./discardDecisionRecord";
import {
  type LifetimeTotals,
  emptyLifetime,
  parseLifetime,
} from "./discardTallyLifetime";
import {
  type PracticeAttempt,
  type PracticeRecord,
  hasPracticeTiming,
  isStoredPracticeRecord,
  withoutPracticeTiming,
} from "./practiceLedger";
import {
  type PracticeAttemptEntry,
  normalizeAttemptLog,
} from "./practiceAttemptLog";
import { extendDecisionTally, extendPracticeTally } from "./tallyUpdates";
import { forgetPendingRetries, revokePendingConsent } from "./pendingRetries";
import { DISCARD_TALLY_KEY_PREFIX } from "./discardTallyKeyPrefix";
import { encodeTableIdentities } from "./tableIdentityCodec";
import { forgetSkippedHandKeys } from "./skippedHandKeys";
import { hasStoredTrainingConsent } from "./analyticsConsent";
import { isObject } from "./isObject";
import { isRecordedWithinNoise } from "./recordedAdmission";
import { noteSaving } from "./tallySaving";
import { summarizeDecisionTime } from "./decisionTime";
import { withoutStrayDrillRecords } from "./strayDrillRecords";
export type { DiscardDecisionRecord } from "./discardDecisionRecord";
export type { PracticeAttempt, PracticeRecord } from "./practiceLedger";
/*
 * Scoped to the deployment that wrote it. A PR preview and production share
 * an origin — both are pages on the same host, differing only by path — and
 * localStorage is keyed by origin alone, so an unscoped key would let a
 * preview being tested write into the player's real history, permanently.
 */
export const discardTallyKey = `${DISCARD_TALLY_KEY_PREFIX}${import.meta.env.BASE_URL}`;
/*
 * The version travels inside the value rather than in the key, so a future
 * shape can read what came before it and migrate. A version-suffixed key
 * would make every earlier tally invisible instead, which is the same as
 * discarding it.
 *
 * 6 adds DiscardDecisionRecord.oppositeRoleExpectedPointsLoss (#824). No
 * rewrite of existing rows: the field is simply absent on them, and every
 * reader treats absent as unknown rather than as zero.
 *
 * 7 adds DiscardDecisionRecord.sortOrder (#872). No rewrite of existing
 * rows; absent means unknown, never a default order. 8 interns means
 * identities; absent provenance stays unknown. 9 dates practice mastery.
 */
const CURRENT_VERSION = 9;
/*
 * Records are what #719 draws a trend from, so they cannot be replaced by the
 * counters below. They cannot grow without limit either: this shares an origin
 * quota with everything else the app stores. Table identities are interned rather
 * than repeated per row; the quota fallback below preserves this session when
 * a deployment shares its origin with enough other data to exhaust storage.
 */
export const MAX_RECORDS = 10_000;
export interface DiscardTallySummary {
  readonly decisions: number;
  // Something the player did is held for this session only.
  readonly isUnsaved?: boolean;
  readonly isNoticeDismissed?: boolean;
  readonly meanDecisionActiveMs?: number;
  readonly hasTimedOptimalDecisions?: boolean;
  readonly todayMeanDecisionActiveMs?: number;
  readonly meanExpectedPointsLoss: number | null;
  readonly optimalDecisions: number;
  // Read from records rather than counters to compare today against all time without midnight resets.
  readonly todayDecisions: number;
  readonly todayMeanExpectedPointsLoss: number | null;
  readonly todayOptimalDecisions: number;
  readonly todaySkippedHands: number;
  // Hands dealt and abandoned without a discard; counted so averages stay honest about omissions.
  readonly skippedHands: number;
  /*
   * Retained decisions recorded as within simulation noise (#774), which
   * Best choice counts neither way. Only retained records can say so: one
   * that ages out of the record cap stays in the lifetime counters as a
   * decision that was not the best choice.
   */
  readonly todayWithinNoiseDecisions: number;
  readonly withinNoiseDecisions: number;
}
export interface SkippedHand {
  readonly at: number;
}
export interface StoredTally {
  readonly attemptLog?: readonly PracticeAttemptEntry[];
  readonly tableIdentities?: readonly unknown[];
  readonly lifetime: LifetimeTotals;
  readonly practice: readonly PracticeRecord[];
  readonly records: readonly DiscardDecisionRecord[];
  /*
   * Incremented on every write, and the only thing compared when deciding
   * whether storage has moved. Counting rows cannot answer that: at the
   * record cap another tab can add a practice decision without changing a
   * single count, because practice leaves the lifetime totals alone and the
   * cap holds the length steady.
   */
  readonly revision: number;
  // Times only: a skipped hand has no decision to describe, and its cards are not worth keeping to say so.
  readonly skipped: readonly SkippedHand[];
  readonly version: number;
}
const emptyTally: StoredTally = {
  lifetime: emptyLifetime,
  practice: [],
  records: [],
  revision: 0,
  skipped: [],
  version: CURRENT_VERSION,
};
/*
 * Parsed storage is described by interfaces with unknown-typed optional
 * fields rather than by an index signature. An index signature would force
 * bracket access under noPropertyAccessFromIndexSignature, and eslint's
 * dot-notation rule rewrites exactly that back to dots on --fix, so the two
 * gates disagree forever. Declaring the fields settles it in the type.
 */
interface MaybeTally {
  readonly tableIdentities?: unknown;
  readonly attemptLog?: unknown;
  readonly lifetime?: unknown;
  readonly practice?: unknown;
  readonly records?: unknown;
  readonly revision?: unknown;
  readonly skipped?: unknown;
  readonly version?: unknown;
}
const isSkippedHand = (value: unknown): value is SkippedHand =>
  isObject(value) && typeof (value as SkippedHand).at === "number";

/*
 * Only a version this build can name as newer earns write protection (leaving it
 * untouched and reading as empty, so a newer deploy's history is not overwritten).
 * Anything else it cannot read is junk rather than a richer history.
 */
const isFromNewerBuild = (parsed: unknown): boolean =>
  isObject(parsed) &&
  typeof (parsed as MaybeTally).version === "number" &&
  ((parsed as MaybeTally).version as number) > CURRENT_VERSION;

const READ_FIELDS: readonly string[] = [
  "attemptLog",
  "lifetime",
  "practice",
  "records",
  "revision",
  "skipped",
  "tableIdentities",
  "version",
];

const laterFields = (candidate: MaybeTally): object =>
  Object.fromEntries(
    Object.entries(candidate).filter(([key]) => !READ_FIELDS.includes(key)),
  );

const readableTally = (parsed: unknown): MaybeTally | null => {
  if (!isObject(parsed)) {
    return null;
  }
  const candidate = parsed as MaybeTally;
  return typeof candidate.version === "number" &&
    candidate.version <= CURRENT_VERSION
    ? candidate
    : null;
};

/*
 * Null means "present and written by a newer build", which differs from empty
 * in the one way that matters: empty may be written over and this may not.
 * Returning empty for both is what let the next completed discard erase a
 * richer history; returning null for both would brick the tally instead.
 */
const parseStoredTally = (stored: string | null): StoredTally | null => {
  if (stored === null) {
    return emptyTally;
  }
  const parsed: unknown = JSON.parse(stored);
  if (isFromNewerBuild(parsed)) {
    return null;
  }
  const candidate = readableTally(parsed);
  if (candidate === null) {
    return emptyTally;
  }
  const { records } = candidate;
  const practice = Array.isArray(candidate.practice)
    ? candidate.practice.filter(isStoredPracticeRecord)
    : [];
  return {
    // Fields a later build added at the same version; carried so this build's write does not erase them.
    ...laterFields(candidate),
    ...(Array.isArray(candidate.attemptLog)
      ? {
          attemptLog: normalizeAttemptLog(
            candidate.attemptLog,
            Array.isArray(candidate.tableIdentities)
              ? candidate.tableIdentities
              : [],
          ),
        }
      : {}),
    ...(Array.isArray(candidate.tableIdentities)
      ? { tableIdentities: candidate.tableIdentities }
      : {}),
    lifetime: parseLifetime(candidate.lifetime),
    practice,
    /*
     * Filtered on every read rather than migrated behind a version bump,
     * which would make a tally predating the defect unreadable to an older
     * deploy still open in a tab. Readers are clean immediately; the bytes
     * go at the next write that actually persists, so a quota failure leaves
     * them in place and every later read pays to filter them again. Measured
     * at the record cap on desktop Node 24: 0.25ms per read for 50 practice
     * rows against 50 drilled hands, 0.66ms for an implausible all-practice
     * tally, and no phone was measured. Persisting during a read is worse —
     * every tab merely displaying the tally would bump `revision`, and
     * `basisFor` would drop other tabs' unsaved hands.
     */
    records: withoutStrayDrillRecords(
      Array.isArray(records)
        ? normalizeStoredRecords(
            records,
            Array.isArray(candidate.tableIdentities)
              ? candidate.tableIdentities
              : [],
          )
        : [],
      practice,
    ),
    // Absent in a tally written before revisions were kept, which simply starts the count.
    revision: typeof candidate.revision === "number" ? candidate.revision : 0,
    skipped: Array.isArray(candidate.skipped)
      ? candidate.skipped.filter(isSkippedHand)
      : [],
    version: CURRENT_VERSION,
  };
};

// Calendar days in the reader's own zone, which is what "today" means to them; comparing dates avoids doing arithmetic across a daylight-saving change.
export const isSameLocalDay = (one: number, other: number): boolean =>
  new Date(one).toDateString() === new Date(other).toDateString();

const meanOf = (losses: readonly number[]) =>
  losses.length === 0
    ? null
    : losses.reduce((total, loss) => total + loss, 0) / losses.length;

const summarize = (
  { lifetime, records, skipped }: StoredTally,
  now: number,
): DiscardTallySummary => {
  const today = records.filter(
    (record) => !record.isPractice && isSameLocalDay(record.at, now),
  );
  return {
    ...summarizeDecisionTime(lifetime.decisionTime, records, today),
    decisions: lifetime.decisions,
    meanExpectedPointsLoss:
      lifetime.decisions === 0
        ? null
        : lifetime.expectedPointsLossTotal / lifetime.decisions,
    optimalDecisions: lifetime.optimalDecisions,
    skippedHands: lifetime.skippedHands,
    todayDecisions: today.length,
    todayMeanExpectedPointsLoss: meanOf(
      today.map((record) => record.expectedPointsLoss),
    ),
    todayOptimalDecisions: today.filter((record) => record.isOptimal).length,
    todaySkippedHands: skipped.filter((hand) => isSameLocalDay(hand.at, now))
      .length,
    todayWithinNoiseDecisions: today.filter(isRecordedWithinNoise).length,
    // Capped at the lifetime's non-best decisions, since malformed counters can lag the records and would turn Best choice negative.
    withinNoiseDecisions: Math.max(
      0,
      Math.min(
        records.filter(isRecordedWithinNoise).length,
        lifetime.decisions - lifetime.optimalDecisions,
      ),
    ),
  };
};

/*
 * In-memory fallback for what could not be saved, so a browser refusing storage
 * accumulates on top of pending session hands rather than resetting to stale storage.
 * If storage moves on independently, the stale branch is dropped to protect other tabs.
 */
let unsavedTally: StoredTally | null = null;
let unsavedBase: StoredTally | null = null;

const sameHistory = (one: StoredTally, other: StoredTally) =>
  one.revision === other.revision;

const forgetUnsaved = () => {
  unsavedTally = null;
  unsavedBase = null;
};

// A failed read says nothing about what is stored, so unlike absent or malformed data it must not be written over.
const unreadable = "unreadable";

// When storage can be read, the unsaved copy only while it still holds what the copy grew from; dropping this tab's pending hands beats costing another tab its whole history.
const basisFor = (persisted: StoredTally | typeof unreadable): StoredTally => {
  if (persisted === unreadable) {
    return unsavedTally ?? emptyTally;
  }
  if (
    unsavedTally !== null &&
    unsavedBase !== null &&
    sameHistory(persisted, unsavedBase)
  ) {
    return unsavedTally;
  }
  forgetUnsaved();
  return persisted;
};

const parseOrEmpty = (stored: string | null): StoredTally | null => {
  try {
    return parseStoredTally(stored);
  } catch {
    return emptyTally;
  }
};

const readPersisted = (): StoredTally | typeof unreadable | null => {
  try {
    return parseOrEmpty(localStorage.getItem(discardTallyKey));
  } catch {
    return unreadable;
  }
};

export const readTallyForDisplay = (): StoredTally => {
  const persisted = readPersisted();
  return persisted === null ? emptyTally : basisFor(persisted);
};

export const hasRecordedAuthenticDecision = (handKey: string): boolean =>
  readTallyForDisplay().records.some(
    (record) => record.handKey === handKey && !record.isPractice,
  );

export const readDiscardTally = (now: number): DiscardTallySummary =>
  summarize(readTallyForDisplay(), now);

/*
 * The counters are deliberately redundant with the records. Records are
 * trimmed once they reach the cap, and a mean recomputed from survivors would
 * quietly change at that moment; keeping counters means trimming costs the
 * trend its oldest detail and never costs the headline its meaning.
 */
export interface DiscardDecisionOutcome {
  readonly recorded: boolean;
  readonly summary: DiscardTallySummary;
}

type TallyObserver = (was: StoredTally, now: StoredTally, ok: boolean) => void;
const withAllowedTiming = (tally: StoredTally): StoredTally =>
  hasStoredTrainingConsent() || !tally.practice.some(hasPracticeTiming)
    ? tally
    : { ...tally, practice: tally.practice.map(withoutPracticeTiming) };

const extendStoredTally = (
  at: number,
  extend: (tally: StoredTally) => StoredTally,
  onRecorded?: TallyObserver,
): DiscardDecisionOutcome => {
  /*
   * Storage is consulted even when a write failed earlier, because the
   * failure may have been transient and another tab may have written a newer
   * schema since. Trusting the in-memory copy alone would let this build
   * flush its own history over that one the moment writing worked again.
   */
  const persisted = readPersisted();
  const stored = persisted === null ? null : basisFor(persisted);
  /*
   * A tally this build cannot read is left exactly as it is. Recording over
   * it would discard a richer history for the sake of one hand, and the tab
   * that can read it is the one that should keep writing it.
   */
  if (stored === null) {
    return { recorded: false, summary: summarize(emptyTally, at) };
  }
  const extended = extend(stored);
  if (extended === stored) {
    return { recorded: false, summary: summarize(stored, at) };
  }
  // Every write advances the revision, which is what lets another tab's write be noticed at all.
  const next: StoredTally = {
    ...withAllowedTiming(extended),
    revision: extended.revision + 1,
  };
  if (persisted === unreadable) {
    // Held for this session only; with no basis, the next successful read drops it in favor of the stored history.
    unsavedTally = next;
    noteSaving(null);
  } else {
    try {
      localStorage.setItem(
        discardTallyKey,
        JSON.stringify(encodeTableIdentities(next)),
      );
      forgetUnsaved();
      // Dated now rather than `at`, which for a late write can be an earlier day.
      noteSaving(() => summarize(next, Date.now()));
    } catch {
      /*
       * A quota or a storage-disabled browser must not break the deal. The
       * summary still reflects this hand, and the tally it could not persist is
       * kept so the rest of the session accumulates onto it rather than onto
       * the unchanged stored value.
       */
      unsavedTally = next;
      noteSaving(null);
      // The first failure's basis is kept through a run of them, so a later success still compares against what storage held before any of this.
      unsavedBase ??= persisted;
    }
  }
  onRecorded?.(stored, next, unsavedTally === null);
  return { recorded: true, summary: summarize(next, at) };
};

export const recordDiscardDecisionOutcome = (
  decision: DiscardDecisionRecord,
): DiscardDecisionOutcome => {
  /*
   * Rejects a non-finite or negative `at`/`expectedPointsLoss` before either
   * reaches recency math, the same boundary recordPracticeAttempt already
   * guards below. Without this, a bad caller payload's NaN or Infinity would
   * poison recencyAt via Math.max and, because each later decision's recency
   * floor is derived from the one before it, corrupt every decision recorded
   * afterward too — not just this one.
   */
  if (
    typeof decision.at !== "number" ||
    !Number.isFinite(decision.at) ||
    decision.at < 0 ||
    typeof decision.expectedPointsLoss !== "number" ||
    !Number.isFinite(decision.expectedPointsLoss) ||
    decision.expectedPointsLoss < 0
  ) {
    return { recorded: false, summary: readDiscardTally(Date.now()) };
  }
  return extendStoredTally(decision.at, (tally) =>
    extendDecisionTally(tally, decision, MAX_RECORDS),
  );
};

export const recordDiscardDecision = (
  decision: DiscardDecisionRecord,
): DiscardTallySummary => recordDiscardDecisionOutcome(decision).summary;

export const recordPracticeAttempt = (
  attempt: PracticeAttempt,
  onRecorded?: TallyObserver,
  commitConsented = true,
): DiscardTallySummary => {
  if (
    typeof attempt?.at !== "number" ||
    !Number.isFinite(attempt.at) ||
    attempt.at < 0
  ) {
    return readDiscardTally(Date.now());
  }
  return extendStoredTally(
    attempt.at,
    (tally) =>
      extendPracticeTally(tally, attempt, {
        // A grant given while grading does not cover a retry committed before it.
        consented: commitConsented && hasStoredTrainingConsent(),
        maxRecords: MAX_RECORDS,
      }),
    onRecorded,
  ).summary;
};

/*
 * A hand the player asked for and left without a discard. Recorded rather
 * than ignored so the averages stay honest about what they leave out: a
 * player who abandons the hands they find hard would otherwise show a better
 * average for having avoided them.
 */
export const recordSkippedHand = (at: number): DiscardTallySummary =>
  extendStoredTally(at, (tally) => ({
    ...tally,
    lifetime: {
      ...tally.lifetime,
      skippedHands: tally.lifetime.skippedHands + 1,
    },
    skipped: [...tally.skipped, { at }].slice(-MAX_RECORDS),
  })).summary;

// Exported for the specs and stories that need a browser with no history.
export const clearDiscardTally = () => {
  forgetSkippedHandKeys();
  forgetPendingRetries();
  forgetUnsaved();
  localStorage.removeItem(discardTallyKey);
  noteSaving(() => summarize(emptyTally, Date.now()));
};

// Every write drops these too, so an unsaved copy cannot bring them back after withdrawal.
export const dropPracticeTiming = (): void => {
  if (!hasStoredTrainingConsent()) {
    revokePendingConsent();
  }
  extendStoredTally(Date.now(), withAllowedTiming);
};
