import { findCostlyPlays, recordCostlyPlays } from "../ui/costlyPlays";
import type { BotHandResult } from "../game/botHand";
import type { ReviewedPlay } from "../game/policyReview";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { recordPeggingLoss } from "../ui/playLosses";
import { totalPeggingLoss } from "./playCostText";

export const recordReviewedPlays = (
  hand: BotHandResult,
  plays: readonly ReviewedPlay[],
  handId: string,
) => {
  recordPeggingLoss(handId, totalPeggingLoss(plays));
  recordCostlyPlays(
    handId,
    findCostlyPlays(hand, plays, {
      at: Date.now(),
      handId,
      policy: policyFilesId,
    }),
  );
};
