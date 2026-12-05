import { type DiscardDecisionRecord, type StoredTally } from "./discardTally";
import { type PracticeRecord, SUCCESSES_FOR_MASTERY } from "./practiceLedger";
import { type Card } from "../game/Card";
import { CribRole } from "../game/expectedCribPoints";
import type { TableIdentity } from "../game/tableIdentity";
import { isAdmittedMistake } from "./recordedAdmission";
import { isTimedOptimalDecision } from "./decisionTime";
import { parseHandKey } from "./handKey";

export { SUCCESSES_FOR_MASTERY } from "./practiceLedger";

export const MIN_DISTINCT_LOSSES_FOR_QUANTILES = 3;
const OFFSET_HIGH_QUANTILE = 2;
const FRACTION_ONE_THIRD_DIVISOR = 3;
const FRACTION_TWO_THIRDS_NUMERATOR = 2;
const FRACTION_TWO_THIRDS_DENOMINATOR = 3;
const FRACTION_TWO_THIRDS =
  FRACTION_TWO_THIRDS_NUMERATOR / FRACTION_TWO_THIRDS_DENOMINATOR;
export type MistakeQueueSortOrder =
  "highestLoss" | "longestTime" | "mostRecent" | "priority";

export type MistakeQueueStatusFilter = "active" | "all" | "mastered";

export type MistakeQueueRoleFilter = "all" | "dealer" | "pone";

export type MistakeQueueQuantileFilter = "all" | "high" | "low" | "medium";

export type LossQuantile = "high" | "low" | "medium" | null;

export interface MistakeQueueQuantileThresholds {
  readonly highThreshold: number;
  readonly mediumThreshold: number;
}

export interface MistakeQueueItem {
  readonly tableIdentity?: TableIdentity | null;
  readonly attempts: number;
  readonly cards: readonly Card[];
  readonly consecutiveSuccesses: number;
  readonly cribRole: CribRole;
  readonly decisionActiveMs?: number;
  readonly handKey: string;
  readonly isBestChoice?: boolean;
  readonly isMastered: boolean;
  readonly lastAttemptAt: number;
  readonly lossIfWrong: number;
  readonly lossQuantile: LossQuantile;
  readonly originalDecisionAt: number;
  readonly pWrong: number;
  readonly previousDiscard: string | null;
  // The cost of `previousDiscard` itself, from the same record — not `lossIfWrong`, which averages every wrong attempt.
  readonly previousDiscardLoss: number;
  /*
   * What that same discard would have cost under the reversed crib role
   * (#824), read straight from the record rather than re-derived, so the
   * queue can show both figures without classifying anything. Null on every
   * record written before store version 6, which is unknown and not zero.
   */
  readonly previousDiscardOppositeRoleLoss: number | null;
  readonly priority: number;
  readonly wrong: number;
}

export const computeLossQuantileThresholds = (
  losses: readonly number[],
): MistakeQueueQuantileThresholds => {
  if (losses.length === 0) {
    return { highThreshold: 0, mediumThreshold: 0 };
  }
  const uniqueLosses = new Set(losses);
  if (uniqueLosses.size < MIN_DISTINCT_LOSSES_FOR_QUANTILES) {
    return { highThreshold: 0, mediumThreshold: 0 };
  }

  const sortedDistinct = Array.from(uniqueLosses).sort(
    (one, other) => one - other,
  );

  const mediumIndex = Math.min(
    sortedDistinct.length - OFFSET_HIGH_QUANTILE,
    Math.max(1, Math.floor(sortedDistinct.length / FRACTION_ONE_THIRD_DIVISOR)),
  );
  const highIndex = Math.min(
    sortedDistinct.length - 1,
    Math.max(
      mediumIndex + 1,
      Math.floor(sortedDistinct.length * FRACTION_TWO_THIRDS),
    ),
  );

  // eslint-disable-next-line security/detect-object-injection
  const highThreshold = Number(sortedDistinct[highIndex]);
  // eslint-disable-next-line security/detect-object-injection
  const mediumThreshold = Number(sortedDistinct[mediumIndex]);

  return {
    highThreshold,
    mediumThreshold,
  };
};

export const classifyLossQuantile = (
  loss: number,
  thresholds: MistakeQueueQuantileThresholds,
): LossQuantile => {
  if (
    thresholds.highThreshold === 0 ||
    thresholds.mediumThreshold === 0 ||
    thresholds.highThreshold <= thresholds.mediumThreshold
  ) {
    return null;
  }

  if (loss >= thresholds.highThreshold) {
    return "high";
  }
  if (loss >= thresholds.mediumThreshold) {
    return "medium";
  }
  return "low";
};

export const computePriority = (lossIfWrong: number, pWrong: number): number =>
  lossIfWrong * pWrong;

interface HandAggregate {
  tableIdentity: TableIdentity | null;
  discardKey: string | null;
  decisionActiveMs: number | undefined;
  isMistake: boolean;
  expectedPointsLoss: number;
  handKey: string;
  oppositeRoleExpectedPointsLoss: number | null;
  originalAt: number;
  recencyAt: number;
}

/*
 * The role is deliberately not carried here even though every source record
 * has a cribRole: handKey already encodes it (`${cards}|${cribRole}`), so a
 * second copy could only ever agree with the parsed key or, on corrupt or
 * hand-edited storage, silently disagree with it. Below, the item's cribRole
 * comes from parsing the same handKey this aggregate is keyed by, the same
 * source its cards already come from, rather than from a redundant field
 * that a divergent record could have set to something else.
 */
/*
 * `originalAt` tracks the earliest `at` seen for a handKey across every
 * duplicate, independently of which duplicate's other fields win below.
 * Normal play never records two *authentic* DiscardDecisionRecords for one
 * handKey — recordDiscardDecision absorbs an authentic decision into an
 * authentic record of that hand — so duplicates here arise only from a
 * genuinely rare cross-tab race or from hand-edited/legacy storage. The
 * qualifier is not pedantry: since #830 a practice record and an authentic
 * one can validly share a handKey, and only the isMistake filter below
 * keeping practice out is what leaves this map seeing at most one row.
 * The rest of the aggregate (loss, discard, recency) still tracks whichever
 * duplicate is most recent, since that is the mistake's current state; only
 * the moment the player first made it stays fixed to the earliest record,
 * which is what MistakeQueueItem.originalDecisionAt promises callers.
 */
const aggregateMistakeRecords = (
  records: readonly DiscardDecisionRecord[],
  includeTimedOptimal: boolean,
): Map<string, HandAggregate> => {
  const map = new Map<string, HandAggregate>();

  for (const record of records) {
    const isMistake = isAdmittedMistake(record);
    if (isMistake || (includeTimedOptimal && isTimedOptimalDecision(record))) {
      const existing = map.get(record.handKey);
      const recencyAt = record.recencyAt ?? record.at;
      const originalAt = existing
        ? Math.min(existing.originalAt, record.at)
        : record.at;
      const replacesExisting =
        !existing ||
        (isMistake === existing.isMistake
          ? recencyAt >= existing.recencyAt
          : isMistake);
      map.set(
        record.handKey,
        replacesExisting
          ? {
              decisionActiveMs: record.decisionActiveMs,
              discardKey: record.discardKey,
              expectedPointsLoss: record.expectedPointsLoss,
              handKey: record.handKey,
              isMistake,
              oppositeRoleExpectedPointsLoss:
                record.oppositeRoleExpectedPointsLoss ?? null,
              originalAt,
              recencyAt,
              tableIdentity: record.tableIdentity ?? null,
            }
          : { ...existing, originalAt },
      );
    }
  }

  return map;
};

interface CandidateParams {
  aggregate: HandAggregate;
  cards: readonly Card[];
  cribRole: CribRole;
  practice?: PracticeRecord | undefined;
}

const createCandidateQueueItem = ({
  aggregate,
  cards,
  cribRole,
  practice,
}: CandidateParams) => {
  const consecutiveSuccesses = practice?.consecutiveSuccesses ?? 0;
  const isMastered = consecutiveSuccesses >= SUCCESSES_FOR_MASTERY;
  const attempts = (practice?.attempts ?? 0) + 1;
  const wrong = (practice?.wrong ?? 0) + Number(aggregate.isMistake);
  const pWrong = wrong / attempts;

  const totalWrongLoss =
    (practice?.totalWrongLoss ?? 0) +
    (aggregate.isMistake ? aggregate.expectedPointsLoss : 0);
  const lossIfWrong = wrong === 0 ? 0 : totalWrongLoss / wrong;
  const priority = computePriority(lossIfWrong, pWrong);
  const lastAttemptAt = practice
    ? Math.max(practice.lastAttemptAt, aggregate.recencyAt)
    : aggregate.recencyAt;

  return {
    attempts,
    cards,
    consecutiveSuccesses,
    cribRole,
    ...(typeof aggregate.decisionActiveMs === "number"
      ? { decisionActiveMs: aggregate.decisionActiveMs }
      : {}),
    handKey: aggregate.handKey,
    isMastered,
    isMistake: aggregate.isMistake,
    lastAttemptAt,
    lossIfWrong,
    originalDecisionAt: aggregate.originalAt,
    pWrong,
    previousDiscard: aggregate.discardKey,
    previousDiscardLoss: aggregate.expectedPointsLoss,
    previousDiscardOppositeRoleLoss: aggregate.oppositeRoleExpectedPointsLoss,
    priority,
    tableIdentity: aggregate.tableIdentity,
    wrong,
  };
};

export const buildMistakeQueue = (
  tally: StoredTally,
  includeTimedOptimal = false,
): readonly MistakeQueueItem[] => {
  const mistakeMap = aggregateMistakeRecords(
    tally.records,
    includeTimedOptimal,
  );
  if (mistakeMap.size === 0) {
    return [];
  }

  const practiceMap = new Map(
    (tally.practice ?? []).map((item) => [item.handKey, item]),
  );

  const candidateItems: ReturnType<typeof createCandidateQueueItem>[] = [];

  for (const aggregate of mistakeMap.values()) {
    const parsedKey = parseHandKey(aggregate.handKey);
    if (parsedKey) {
      candidateItems.push(
        createCandidateQueueItem({
          aggregate,
          cards: parsedKey.cards,
          cribRole: parsedKey.cribRole,
          practice: practiceMap.get(aggregate.handKey),
        }),
      );
    }
  }

  const losses = candidateItems.flatMap((item) =>
    item.isMistake ? [item.lossIfWrong] : [],
  );
  const thresholds = computeLossQuantileThresholds(losses);

  return candidateItems.map(({ isMistake, ...item }) => ({
    ...item,
    ...(isMistake ? {} : { isBestChoice: true }),
    lossQuantile: isMistake
      ? classifyLossQuantile(item.lossIfWrong, thresholds)
      : null,
  }));
};

export const filterMistakeQueue = (
  items: readonly MistakeQueueItem[],
  filters: {
    readonly quantileFilter?: MistakeQueueQuantileFilter;
    readonly roleFilter?: MistakeQueueRoleFilter;
    readonly statusFilter?: MistakeQueueStatusFilter;
  },
): readonly MistakeQueueItem[] => {
  const {
    quantileFilter = "all",
    roleFilter = "all",
    statusFilter = "all",
  } = filters;

  return items.filter((item) => {
    if (statusFilter === "active" && item.isMastered) {
      return false;
    }
    if (statusFilter === "mastered" && !item.isMastered) {
      return false;
    }

    if (roleFilter === "dealer" && item.cribRole !== CribRole.Dealer) {
      return false;
    }
    if (roleFilter === "pone" && item.cribRole !== CribRole.Pone) {
      return false;
    }

    if (quantileFilter !== "all" && item.lossQuantile !== quantileFilter) {
      return false;
    }

    return true;
  });
};

const UNKNOWN_DECISION_TIME = -1;

const getSortDeltas = (
  firstItem: MistakeQueueItem,
  secondItem: MistakeQueueItem,
  sortOrder: MistakeQueueSortOrder,
): { primaryDelta: number; secondaryDelta: number } => {
  if (sortOrder === "priority") {
    return {
      primaryDelta: secondItem.priority - firstItem.priority,
      secondaryDelta: secondItem.lossIfWrong - firstItem.lossIfWrong,
    };
  }
  if (sortOrder === "highestLoss") {
    return {
      primaryDelta: secondItem.lossIfWrong - firstItem.lossIfWrong,
      secondaryDelta: secondItem.priority - firstItem.priority,
    };
  }
  return {
    primaryDelta:
      sortOrder === "longestTime"
        ? (secondItem.decisionActiveMs ?? UNKNOWN_DECISION_TIME) -
          (firstItem.decisionActiveMs ?? UNKNOWN_DECISION_TIME)
        : secondItem.lastAttemptAt - firstItem.lastAttemptAt,
    secondaryDelta: secondItem.priority - firstItem.priority,
  };
};

/*
 * `index` is always within `[0, items.length)` at every call site below —
 * each is derived from `items.length` — so the cast states a fact the
 * bounded arithmetic already guarantees rather than papering over a real
 * chance of undefined. `.at()` keeps this off `security/detect-object-injection`.
 */
const itemAt = (
  items: readonly MistakeQueueItem[],
  index: number,
): MistakeQueueItem => items.at(index) as MistakeQueueItem;

/*
 * Draws one active (non-mastered) hand using the recorded-attempt priority
 * that also ranks the browse list, so sorting and automatic practice agree
 * without scoring history under current tables. Priority is the expected
 * points one correct drill recovers. `random` is a uniform value in [0, 1);
 * callers pass their existing generator. When every active hand still has
 * priority 0 (no wrong attempt has cost anything yet), the draw falls back
 * to uniform so a hand is still dealt. `excludeHandKey` drops the hand just
 * drilled so a run never deals it twice in a row, unless it is the only
 * active hand left. Returns null only when no active hand exists.
 */
export const sampleMistakeQueueByPriority = (
  items: readonly MistakeQueueItem[],
  random: number,
  excludeHandKey: string | null = null,
): MistakeQueueItem | null => {
  const active = items.filter((item) => !item.isMastered);
  if (active.length === 0) {
    return null;
  }
  const eligible =
    excludeHandKey === null || active.length === 1
      ? active
      : active.filter((item) => item.handKey !== excludeHandKey);
  // A non-finite `random` would sail through Math.min/Math.max as NaN and make every comparison below false, pinning the draw to the last item; treat it as the start of the range.
  const safeRandom = Number.isFinite(random) ? random : 0;
  const clampedRandom = Math.min(Math.max(safeRandom, 0), 1 - Number.EPSILON);
  const totalPriority = eligible.reduce((sum, item) => sum + item.priority, 0);
  if (totalPriority <= 0) {
    return itemAt(eligible, Math.floor(clampedRandom * eligible.length));
  }

  const target = clampedRandom * totalPriority;
  let cumulative = 0;
  // The last item carries whatever weight the loop did not consume, including any left by floating-point drift in the running sum.
  for (let index = 0; index < eligible.length - 1; index += 1) {
    cumulative += itemAt(eligible, index).priority;
    if (target < cumulative) {
      return itemAt(eligible, index);
    }
  }
  return itemAt(eligible, eligible.length - 1);
};

export const sortMistakeQueue = (
  items: readonly MistakeQueueItem[],
  sortOrder: MistakeQueueSortOrder,
): readonly MistakeQueueItem[] => {
  const sorted = [...items];

  sorted.sort((firstItem, secondItem) => {
    const { primaryDelta, secondaryDelta } = getSortDeltas(
      firstItem,
      secondItem,
      sortOrder,
    );

    if (primaryDelta !== 0) {
      return primaryDelta;
    }
    if (secondaryDelta !== 0) {
      return secondaryDelta;
    }
    if (secondItem.lastAttemptAt !== firstItem.lastAttemptAt) {
      return secondItem.lastAttemptAt - firstItem.lastAttemptAt;
    }
    return firstItem.handKey.localeCompare(secondItem.handKey);
  });

  return sorted;
};
