import {
  type RecordedAdmission,
  normalizeAdmission,
} from "./recordedAdmission";
import {
  resolveStoredReference,
  withoutUnreadableReference,
} from "./tableIdentityCodec";
import { CARDS_PER_DISCARD } from "../game/facts";
import { CribRole } from "../game/expectedCribPoints";
import { SortOrder } from "./SortOrder";
import { type TableIdentity } from "../game/tableIdentity";
import { isFiniteNonNegative } from "./isFiniteNonNegative";
import { isObject } from "./isObject";
import { parseHand } from "../game/Card";
import { sortUrlValue } from "./urlAnalysisState";

export interface DiscardDecisionRecord {
  // A later build's table reference this build cannot read, kept so a write can restore it.
  readonly unreadableTableIdentity?: unknown;
  readonly tableIdentity?: TableIdentity | null;
  readonly recordedAdmission?: RecordedAdmission | null;
  readonly at: number;
  readonly cribRole: CribRole;
  readonly decisionActiveMs?: number;
  // Serialized in deal order; null on records from versions before 3.
  readonly discardKey: string | null;
  // Cards and role; collapses re-renders from Back/Forward/sorts/reloads.
  readonly handKey: string;
  readonly expectedPointsLoss: number;
  readonly isOptimal: boolean;
  // Seeded, deep-linked, and manually entered hands are kept but excluded from headline averages.
  readonly isPractice: boolean;
  /*
   * What the same discard would have cost had the crib been the other
   * player's (#824). Absent on every record written before version 6, and
   * absent means unknown rather than zero: zero is a real and interesting
   * value here — it says the discard was exactly best for the role the
   * player did not hold — so a missing figure must never be read as one.
   */
  readonly oppositeRoleExpectedPointsLoss?: number;
  // Monotonic recording order for queue recency; `at` remains the calendar event time.
  readonly recencyAt?: number;
  /*
   * The sort order on screen when this discard was completed, spelled as
   * sortUrlValue does. Absent on records written before version 7 and means
   * unknown: nothing observed it, so it must never be inferred or defaulted.
   */
  readonly sortOrder?: string;
}

/*
 * Parsed storage is described by an interface with unknown-typed optional
 * fields rather than an index signature. An index signature would force
 * bracket access under noPropertyAccessFromIndexSignature, and eslint's
 * dot-notation rule rewrites exactly that back to dots on --fix, so the two
 * gates disagree forever. Declaring the fields settles it in the type.
 */
// Not parseSortParam, which ignores case: "Ascending" would pass it and split one order in two for a reader grouping by the string.
const STORED_SORT_ORDERS: readonly string[] =
  Object.values(SortOrder).map(sortUrlValue);

interface MaybeDecisionRecord {
  readonly at?: unknown;
  readonly cribRole?: unknown;
  readonly decisionActiveMs?: unknown;
  readonly discardKey?: unknown;
  readonly handKey?: unknown;
  readonly expectedPointsLoss?: unknown;
  readonly isOptimal?: unknown;
  readonly isPractice?: unknown;
  readonly oppositeRoleExpectedPointsLoss?: unknown;
  readonly recencyAt?: unknown;
  readonly sortOrder?: unknown;
}

/*
 * The shape as storage holds it, which differs from the parsed record in
 * one place only: discardKey may simply be absent on a record written
 * before version 3. Derived rather than re-declared so a field added to one
 * cannot be forgotten on the other.
 */
interface StoredDecisionRecord extends Omit<
  DiscardDecisionRecord,
  "discardKey"
> {
  readonly discardKey?: string | null;
}

/*
 * Finite and non-negative, not just a JavaScript `number`: NaN and Infinity
 * both satisfy that bare type, and either one poisons every later record's
 * recencyAt once it reaches normalizeStoredRecords below, since Math.max
 * with a NaN argument returns NaN and each record's monotonic floor is
 * derived from the one before it.
 */
const isStoredDecisionRecord = (
  value: unknown,
): value is StoredDecisionRecord => {
  if (!isObject(value)) {
    return false;
  }
  const candidate = value as MaybeDecisionRecord;
  return (
    isFiniteNonNegative(candidate.at) &&
    typeof candidate.handKey === "string" &&
    isFiniteNonNegative(candidate.expectedPointsLoss) &&
    typeof candidate.isOptimal === "boolean" &&
    typeof candidate.isPractice === "boolean" &&
    (candidate.cribRole === CribRole.Dealer ||
      candidate.cribRole === CribRole.Pone) &&
    (typeof candidate.discardKey === "undefined" ||
      candidate.discardKey === null ||
      typeof candidate.discardKey === "string") &&
    (typeof candidate.oppositeRoleExpectedPointsLoss === "undefined" ||
      isFiniteNonNegative(candidate.oppositeRoleExpectedPointsLoss)) &&
    (typeof candidate.sortOrder === "undefined" ||
      (typeof candidate.sortOrder === "string" &&
        STORED_SORT_ORDERS.includes(candidate.sortOrder)))
  );
};

const normalizeDiscardKey = (discardKey: unknown): string | null => {
  if (typeof discardKey !== "string") {
    return null;
  }
  try {
    return parseHand(discardKey).length === CARDS_PER_DISCARD
      ? discardKey
      : null;
  } catch {
    return null;
  }
};

const normalizeRecencyAt = (recencyAt: unknown, at: number): number =>
  typeof recencyAt === "number" && Number.isFinite(recencyAt) && recencyAt >= 0
    ? recencyAt
    : at;

/*
 * Legacy records carry no recencyAt and fall back to their own `at`, but
 * normalizing each independently let a clock rolled back between two
 * authentic decisions leave both with the same or an inverted value —
 * "Most recent" then ranked the earlier decision above the later one after
 * migration. The array's own insertion order is the missing signal: walking
 * it in order and forcing each recencyAt past the previous one derives a
 * monotonic history from records that never recorded one.
 */
export const normalizeStoredRecords = (
  records: readonly unknown[],
  identities: readonly unknown[],
): readonly DiscardDecisionRecord[] => {
  const normalized: DiscardDecisionRecord[] = [];
  for (const record of records) {
    if (isStoredDecisionRecord(record)) {
      const previousRecencyAt =
        normalized[normalized.length - 1]?.recencyAt ?? record.at - 1;
      const { decisionActiveMs, ...decision } =
        withoutUnreadableReference(record);
      normalized.push({
        ...decision,
        ...(isFiniteNonNegative(decisionActiveMs) ? { decisionActiveMs } : {}),
        // Absent in a record written before version 3, or invalid, permanently null.
        discardKey: normalizeDiscardKey(record.discardKey),
        recencyAt: Math.max(
          normalizeRecencyAt(record.recencyAt, record.at),
          previousRecencyAt + 1,
        ),
        ...(typeof record.recordedAdmission === "undefined"
          ? {}
          : {
              // Kept as written rather than as judged, so the next write cannot erase an admission this build cannot read.
              // Every reader re-normalizes it, so an unreadable shape only ever reads as no admission.
              recordedAdmission:
                normalizeAdmission(record.recordedAdmission) ??
                record.recordedAdmission,
            }),
        ...resolveStoredReference(record.tableIdentity, identities),
      });
    }
  }
  return normalized;
};

export const latestDecisionRecencyAt = (
  records: readonly DiscardDecisionRecord[],
  fallback: number,
): number =>
  records.reduce(
    (latestAt, record) =>
      Math.max(latestAt, normalizeRecencyAt(record.recencyAt, record.at)),
    fallback,
  );
