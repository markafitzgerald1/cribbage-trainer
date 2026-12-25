import { findCostlyPlays, recordCostlyPlays } from "../ui/costlyPlays";
import type { BotHandResult } from "../game/botHand";
import type { PeggingReview } from "./useHandReview";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { useEffect } from "react";

export const useCostlyPlays = (
  hand: BotHandResult,
  review: PeggingReview,
  handId: string,
) => {
  useEffect(() => {
    if (typeof review === "object") {
      recordCostlyPlays(
        handId,
        findCostlyPlays(hand, review, {
          at: Date.now(),
          handId,
          policy: policyFilesId,
        }),
      );
    }
  }, [hand, handId, review]);
};
