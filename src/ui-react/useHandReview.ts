import type { BotHandResult, BotShardLookup } from "../game/botHand";
import {
  type ReviewedPlay,
  playerKeep,
  reviewPegging,
} from "../game/policyReview";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CribRole } from "../game/expectedCribPoints";
import { DEALER } from "../game/pegging";
import type { DealtCard } from "../game/DealtCard";
import type { UncertaintySource } from "../game/uncertaintyLoader";
import { loadUnreported } from "../ui/trainingTelemetry";
import { readSynchronousExpectedTables } from "./expectedTables";
import { recordReviewedPlays } from "./recordReviewedPlays";
import { shippedCribUncertainty } from "../game/cribUncertaintyLoader";
import { shippedPlayUncertainty } from "../game/playUncertaintyLoader";
import { totalPeggingLoss } from "./playCostText";
import { useChosenDiagnosticInfo } from "./useChosenDiagnosticInfo";
import { useRetryFocus } from "./useRetryFocus";

const playerDeal = (hand: BotHandResult): readonly DealtCard[] =>
  hand.playerDeal.map((card, dealOrder) => ({
    ...card,
    dealOrder,
    kept: playerKeep(hand).includes(card),
  }));

const unreported = (source: UncertaintySource): UncertaintySource => ({
  getUncertaintySync: source.getUncertaintySync,
  loadUncertainty: () => loadUnreported(source.loadUncertainty),
});
const cribUncertaintySource = unreported(shippedCribUncertainty);
const playUncertaintySource = unreported(shippedPlayUncertainty);
const settleVerdict = () =>
  Promise.allSettled([
    cribUncertaintySource.loadUncertainty(),
    playUncertaintySource.loadUncertainty(),
  ]);

export const useDiscardReview = (hand: BotHandResult) => {
  // The bot's own discard needed both tables, so a hand that finished has them.
  const tables = useMemo(() => readSynchronousExpectedTables(), []);
  const dealtCards = useMemo(() => playerDeal(hand), [hand]);
  const cribRole = hand.playerSeat === DEALER ? CribRole.Dealer : CribRole.Pone;
  const diagnostics = useChosenDiagnosticInfo({
    cribRole,
    cribUncertaintySource,
    dealtCards,
    playUncertaintySource,
    tables,
  });
  return {
    best: diagnostics.scoredOptions.at(0) ?? null,
    cribRole,
    dealtCards,
    diagnostics,
    kept: dealtCards.filter(({ kept }) => kept),
    settleVerdict,
    thrown: dealtCards.filter(({ kept }) => !kept),
  };
};

export type PeggingReview = readonly ReviewedPlay[] | "loading" | "unavailable";

export const usePeggingReview = (
  hand: BotHandResult,
  lookup: BotShardLookup,
  {
    handId,
    reportPeggingLoss,
  }: {
    readonly handId: string;
    readonly reportPeggingLoss: (loss: number) => void;
  },
) => {
  const [review, setReview] = useState<PeggingReview>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const settle = (next: PeggingReview) => {
      if (isCurrent) {
        setReview(next);
      }
    };
    reviewPegging(hand, lookup).then(
      (plays) => {
        settle(plays ?? "unavailable");
        // Also after the next deal has closed the review, or a slow download would lose the hand's figures.
        if (plays !== null) {
          recordReviewedPlays(hand, plays, handId);
          const loss = totalPeggingLoss(plays);
          if (loss !== null) {
            reportPeggingLoss(loss);
          }
        }
      },
      () => settle("unavailable"),
    );
    return () => {
      isCurrent = false;
    };
  }, [attempt, hand, handId, lookup, reportPeggingLoss]);

  const retry = useCallback(() => {
    setReview("loading");
    setAttempt((count) => count + 1);
  }, []);
  const retryFocus = useRetryFocus(
    review === "unavailable",
    typeof review === "object",
    retry,
  );
  return { ...retryFocus, review };
};
