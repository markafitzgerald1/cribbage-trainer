import { costlyTablesId, recordCostlyDiscard } from "../ui/costlyDiscards";
import { serializeCard, serializeHand } from "../game/Card";
import type { BotHandResult } from "../game/botHand";
import { DEALER } from "../game/pegging";
import type { useDiscardReview } from "./useHandReview";
import { useEffect } from "react";

// Kept only when the review calls the throw a loss, as noise is not a mistake.
export const useRecordCostlyDiscard = (
  hand: BotHandResult,
  { best, diagnostics, thrown }: ReturnType<typeof useDiscardReview>,
  handId: string,
): void => {
  const { captionAriaLabel, chosenClassification, withinNoiseThreshold } =
    diagnostics;
  const cost =
    captionAriaLabel === null || withinNoiseThreshold !== null
      ? null
      : (chosenClassification?.netLoss ?? null);
  useEffect(() => {
    if (best === null || cost === null || cost <= 0) {
      return;
    }
    recordCostlyDiscard({
      at: Date.now(),
      best: serializeHand(best.discard),
      cost,
      dealt: serializeHand(hand.playerDeal),
      handId,
      seat: hand.playerSeat === DEALER ? "dealer" : "pone",
      tables: costlyTablesId,
      thrown: thrown.map(serializeCard).join(","),
    });
  }, [best, cost, hand, handId, thrown]);
};
