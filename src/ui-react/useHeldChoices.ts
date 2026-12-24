import {
  type DiscardTallySummary,
  hasRecordedAuthenticDecision,
} from "../ui/discardTally";
import { type MutableRefObject, useCallback, useRef, useState } from "react";
import {
  completionKeyFor,
  toDecisionKeys,
  toDecisionRecord,
} from "./discardDecisionRecord";
import type { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import type { ScoredAnalysisArgs } from "./useScoredDiscard";
import type { SortOrder } from "../ui/SortOrder";
import { claimSkip } from "../ui/skippedHandKeys";
import { discardIsComplete } from "../game/discardIsComplete";
import { readSynchronousExpectedTables } from "./expectedTables";
import type { useAdmissionRecording } from "./useAdmissionRecording";

/*
 * A discard completed before the means arrived, kept as it was chosen: the
 * board may show another discard or another hand by the time it can be scored.
 */
export interface HeldChoice {
  // Bumped to mount a fresh scorer, which is how a failed load is tried again.
  readonly attempt: number;
  readonly captureKey: string;
  readonly cards: readonly DealtCard[];
  readonly cribRole: CribRole;
  readonly decisionActiveMs: number | null;
  readonly discardKey: string;
  readonly handId: string;
  readonly handKey: string;
  readonly sortOrder: SortOrder;
}

export type HeldChoiceScoredHandler = (
  choice: HeldChoice,
  ...args: ScoredAnalysisArgs
) => void;

// Called as a card is toggled, with the cards as that click leaves them.
export type HoldFirstChoice = (
  cards: readonly DealtCard[],
  decisionActiveMs: number | null,
) => void;

interface UseHeldChoicesProps {
  readonly boardHandId: string;
  readonly cribRole: CribRole;
  readonly decidedHands: MutableRefObject<Set<string>>;
  readonly markDiscardCounted: (handId: string, captureKey: string) => void;
  readonly practiceByHand: MutableRefObject<Map<string, boolean>>;
  readonly recordDecision: ReturnType<typeof useAdmissionRecording>;
  readonly setSummary: (summary: DiscardTallySummary) => void;
  readonly sortOrder: SortOrder;
}

export const useHeldChoices = ({
  boardHandId,
  cribRole,
  decidedHands,
  markDiscardCounted,
  practiceByHand,
  recordDecision,
  setSummary,
  sortOrder,
}: UseHeldChoicesProps) => {
  const [choices, setChoices] = useState<readonly HeldChoice[]>([]);
  // Read by report callbacks, whose identity must not change as choices come and go.
  const held = useRef<readonly HeldChoice[]>([]);
  const scored = useRef(new Set<string>());

  const update = useCallback((next: readonly HeldChoice[]) => {
    held.current = next;
    setChoices(next);
  }, []);

  const findHeld = useCallback(
    (handKey: string) =>
      held.current.find((choice) => choice.handKey === handKey) ?? null,
    [],
  );

  const holdFirstChoice: HoldFirstChoice = useCallback(
    (cards, decisionActiveMs) => {
      // With the means in, the board records the choice in this same commit.
      if (
        !discardIsComplete(cards) ||
        readSynchronousExpectedTables() !== null
      ) {
        return;
      }
      const { discardKey, handKey } = toDecisionKeys(cards, cribRole);
      // Study, a hand already decided and a choice already held are all left alone.
      if (
        findHeld(handKey) !== null ||
        practiceByHand.current.get(handKey) !== false ||
        decidedHands.current.has(boardHandId) ||
        hasRecordedAuthenticDecision(handKey)
      ) {
        return;
      }
      // Claimed so another tab cannot charge a skip while this waits; a hand one already charged is not held.
      if (!claimSkip(handKey)) {
        return;
      }
      update([
        ...held.current,
        {
          attempt: 0,
          captureKey: `${boardHandId}|${completionKeyFor(cards, cribRole)}`,
          // Copied because a later toggle changes the board's cards in place.
          cards: cards.map((card) => ({ ...card })),
          cribRole,
          decisionActiveMs,
          discardKey,
          handId: boardHandId,
          handKey,
          sortOrder,
        },
      ]);
    },
    [
      boardHandId,
      cribRole,
      decidedHands,
      findHeld,
      practiceByHand,
      sortOrder,
      update,
    ],
  );

  // A pending admission keeps its choice, so the settled report still carries what was chosen.
  const markScored = useCallback(
    (handKey: string, isSettled: boolean) => {
      scored.current.add(handKey);
      if (isSettled && findHeld(handKey) !== null) {
        update(held.current.filter((choice) => choice.handKey !== handKey));
      }
    },
    [findHeld, update],
  );

  // The board's report waits for an earlier choice, so history stays in the order chosen.
  const isQueued = useCallback(
    (choice: HeldChoice) =>
      held.current.find((other) => !scored.current.has(other.handKey))
        ?.handKey !== choice.handKey,
    [],
  );

  // Another chance for any choice still waiting, when a load may now succeed.
  const retryWaiting = useCallback(() => {
    if (held.current.some((choice) => !scored.current.has(choice.handKey))) {
      update(
        held.current.map((choice) => ({
          ...choice,
          attempt: choice.attempt + Number(!scored.current.has(choice.handKey)),
        })),
      );
    }
  }, [update]);

  const reportHeldScored: HeldChoiceScoredHandler = useCallback(
    (choice, ...[analysis, tableIdentity, admission, judgeAtDeadline]) => {
      const decision = toDecisionRecord({
        ...choice,
        admission,
        analysis,
        isPractice: false,
        tableIdentity,
      });
      // The board may have scored this choice first.
      if (decision === null || findHeld(choice.handKey) === null) {
        return;
      }
      const { recorded, summary } = recordDecision(decision, judgeAtDeadline);
      markScored(choice.handKey, admission !== "pending");
      // This one loaded, so any other that failed can load too.
      retryWaiting();
      // The note about a later selection belongs to the hand still on screen.
      if (recorded && choice.handId === boardHandId) {
        markDiscardCounted(boardHandId, choice.captureKey);
      }
      setSummary(summary);
    },
    [
      boardHandId,
      findHeld,
      markDiscardCounted,
      markScored,
      recordDecision,
      retryWaiting,
      setSummary,
    ],
  );

  return {
    findHeld,
    heldChoices: choices,
    holdFirstChoice,
    isQueued,
    markScored,
    reportHeldChoiceScored: reportHeldScored,
    retryWaiting,
  };
};
