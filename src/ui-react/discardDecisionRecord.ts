import { type Suit, serializeHand } from "../game/Card";
import type { AnalysisRenderedHandler } from "./useScoredDiscard";
import type { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import type { DiscardDecisionRecord } from "../ui/discardTally";
import type { RecordedAdmission } from "../ui/recordedAdmission";
import type { RenderedAnalysis } from "./useDiscardTelemetry";
import type { SortOrder } from "../ui/SortOrder";
import type { TableIdentity } from "../game/tableIdentity";
import { sortUrlValue } from "../ui/urlAnalysisState";
import { toHandKey } from "../ui/handKey";

/*
 * What the board is showing, when it is not showing its own cards: the
 * global suit renaming a practice drill applied to a stored hand to put a
 * relabeled stand-in for it on screen. Callers that are showing the cards
 * they mean pass null, which is every path but a drill.
 *
 * A renaming rather than a canonical key, because the discard is just as
 * relabeled as the hand: undoing one relabeling recovers both, so a record
 * written from it names a discard that is actually in the hand it names.
 * Cribbage has no trump and suits reach scoring only through flushes and his
 * nobs, both preserved under a global renaming, so nothing derived from the
 * recovered cards differs from what the stored hand would have derived.
 */
export type DisplayedHandRelabeling = readonly Suit[];

// What the board reports after the analysis itself: the table, then the admission.
type ScoringRest =
  Parameters<AnalysisRenderedHandler> extends [unknown, ...infer Rest]
    ? Rest
    : never;

export type ReportAnalysisRendered = (
  ...args: [
    analysis: RenderedAnalysis,
    displayedAs: DisplayedHandRelabeling | null,
    ...rest: ScoringRest,
  ]
) => void;

interface DecisionInput {
  readonly admission: RecordedAdmission | null;
  readonly analysis: RenderedAnalysis;
  // The cards as the decision names them, which for a drill is not what the board shows.
  readonly cards: readonly DealtCard[];
  readonly decisionActiveMs: number | null;
  readonly isPractice: boolean;
  readonly sortOrder: SortOrder | null;
  readonly tableIdentity: TableIdentity | null;
}

// A discard's identity: the hand and role plus the cards not kept, so a hand alone is never mistaken for one particular discard of it.
export const completionKeyFor = (
  cards: readonly DealtCard[],
  role: CribRole,
): string =>
  `${toHandKey(cards, role)}|${serializeHand(cards.filter((card) => !card.kept))}`;

export const toDecisionKeys = (
  cards: readonly DealtCard[],
  cribRole: CribRole,
) => ({
  discardKey: serializeHand(cards.filter((card) => !card.kept)),
  handKey: toHandKey(cards, cribRole),
});

type Provenance = Pick<
  DecisionInput,
  "decisionActiveMs" | "isPractice" | "sortOrder"
>;

// A held choice was authentic when it was made, and keeps its own decision time and order.
export const provenanceOf = (
  held: Omit<Provenance, "isPractice"> | null,
  board: Provenance,
): Provenance =>
  held === null
    ? board
    : {
        decisionActiveMs: held.decisionActiveMs,
        isPractice: false,
        sortOrder: held.sortOrder,
      };

// Null for an analysis that says nothing about a discard.
export const toDecisionRecord = ({
  admission,
  analysis: { cribRole, oppositeRoleExpectedPointsLoss, quality },
  cards,
  decisionActiveMs,
  isPractice,
  sortOrder,
  tableIdentity,
}: DecisionInput): DiscardDecisionRecord | null =>
  quality === null
    ? null
    : {
        // Stamped when written, because a second session counts a pending verdict's deadline from here.
        at: Date.now(),
        cribRole,
        ...(decisionActiveMs === null ? {} : { decisionActiveMs }),
        ...toDecisionKeys(cards, cribRole),
        expectedPointsLoss: quality.expectedPointsLoss,
        isOptimal: quality.isOptimal,
        isPractice,
        /*
         * Spread rather than assigned, so an unknown figure leaves the key off
         * the record entirely. Writing it as zero would be indistinguishable
         * from the discard having been exactly best for the role the player
         * did not hold, which is the single most interesting value this field
         * can take (#824).
         */
        ...(typeof oppositeRoleExpectedPointsLoss === "number"
          ? { oppositeRoleExpectedPointsLoss }
          : {}),
        // Not a truthiness check: SortOrder.DealOrder is 0.
        ...(typeof sortOrder === "number"
          ? { sortOrder: sortUrlValue(sortOrder) }
          : {}),
        ...(admission === null ? {} : { recordedAdmission: admission }),
        tableIdentity,
      };
