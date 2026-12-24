import type { HeldChoice, HeldChoiceScoredHandler } from "./useHeldChoices";
import { type ScoredAnalysisArgs, useScoredDiscard } from "./useScoredDiscard";
import { useCallback } from "react";

export interface HeldDiscardScorerProps {
  readonly choice: HeldChoice;
  readonly onScored: HeldChoiceScoredHandler;
}

// Draws nothing: it scores a held choice for the tally, whatever the board shows.
export function HeldDiscardScorer({
  choice,
  onScored,
}: HeldDiscardScorerProps) {
  const handleScored = useCallback(
    (...args: ScoredAnalysisArgs) => {
      onScored(choice, ...args);
    },
    [choice, onScored],
  );
  useScoredDiscard({
    cribRole: choice.cribRole,
    dealtCards: choice.cards,
    onAnalysisRendered: handleScored,
  });
  return null;
}
