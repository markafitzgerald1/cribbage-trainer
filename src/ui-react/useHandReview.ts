import type { BotHandResult, BotShardLookup } from "../game/botHand";
import {
  type ReviewedPlay,
  playerKeep,
  reviewPegging,
} from "../game/policyReview";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CARDS_PER_DISCARD } from "../game/facts";
import { CribRole } from "../game/expectedCribPoints";
import { DEALER } from "../game/pegging";
import type { DealtCard } from "../game/DealtCard";
import { allScoredKeepDiscardsByExpectedNetScoreDescending } from "../analysis/analysis";
import { readSynchronousExpectedTables } from "./expectedTables";
import { shippedCribUncertainty } from "../game/cribUncertaintyLoader";
import { shippedPlayUncertainty } from "../game/playUncertaintyLoader";
import { useChosenDiagnosticInfo } from "./useChosenDiagnosticInfo";
import { useRetryFocus } from "./useRetryFocus";

// The crib holds the player's two cards first.
const playerDeal = (hand: BotHandResult): readonly DealtCard[] => [
  ...playerKeep(hand).map((card, dealOrder) => ({
    ...card,
    dealOrder,
    kept: true,
  })),
  ...hand.crib.slice(0, CARDS_PER_DISCARD).map((card, index) => ({
    ...card,
    dealOrder: playerKeep(hand).length + index,
    kept: false,
  })),
];

export const useDiscardReview = (hand: BotHandResult) => {
  // The bot's own discard needed both tables, so a hand that finished has them.
  const tables = useMemo(() => readSynchronousExpectedTables(), []);
  const dealtCards = useMemo(() => playerDeal(hand), [hand]);
  const cribRole = hand.playerSeat === DEALER ? CribRole.Dealer : CribRole.Pone;
  const scoredOptions = useMemo(
    () =>
      tables === null
        ? []
        : allScoredKeepDiscardsByExpectedNetScoreDescending(
            dealtCards,
            cribRole,
            tables,
          ),
    [cribRole, dealtCards, tables],
  );
  const diagnostics = useChosenDiagnosticInfo({
    cribRole,
    cribUncertaintySource: shippedCribUncertainty,
    dealtCards,
    playUncertaintySource: shippedPlayUncertainty,
    scoredOptions,
    tables,
  });
  return {
    best: scoredOptions.at(0)?.discard ?? null,
    diagnostics,
    thrown: dealtCards.filter(({ kept }) => !kept),
  };
};

export type PeggingReview = readonly ReviewedPlay[] | "loading" | "unavailable";

export const usePeggingReview = (
  hand: BotHandResult,
  lookup: BotShardLookup,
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
      (plays) => settle(plays ?? "unavailable"),
      () => settle("unavailable"),
    );
    return () => {
      isCurrent = false;
    };
  }, [attempt, hand, lookup]);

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
