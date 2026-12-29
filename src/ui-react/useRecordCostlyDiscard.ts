import { costlyTablesId, recordCostlyDiscard } from "../ui/costlyDiscards";
import { serializeCard, serializeHand } from "../game/Card";
import type { BotHandResult } from "../game/botHand";
import { DEALER } from "../game/pegging";
import type { useDiscardReview } from "./useHandReview";
import { useEffect } from "react";

/*
 * Judged once the sidecars settle, even if the next hand was dealt first.
 * A throw within simulation noise is not a mistake, so it is not kept.
 */
export const useRecordCostlyDiscard = (
  hand: BotHandResult,
  {
    best,
    diagnostics,
    settleVerdict,
    thrown,
  }: ReturnType<typeof useDiscardReview>,
  handId: string,
): void => {
  const { chosenClassification, judgeAtDeadline } = diagnostics;
  const cost = chosenClassification?.netLoss ?? 0;
  useEffect(() => {
    if (best === null || cost <= 0) {
      return;
    }
    const at = Date.now();
    // The sidecars report their own failures, so neither promise rejects.
    const record = () => {
      if (!judgeAtDeadline().eligible) {
        return;
      }
      recordCostlyDiscard({
        at,
        best: serializeHand(best.discard),
        cost,
        dealt: serializeHand(hand.playerDeal),
        handId,
        seat: hand.playerSeat === DEALER ? "dealer" : "pone",
        tables: costlyTablesId,
        thrown: thrown.map(serializeCard).join(","),
      });
    };
    settleVerdict().then(record, record);
  }, [best, cost, hand, handId, judgeAtDeadline, settleVerdict, thrown]);
};
