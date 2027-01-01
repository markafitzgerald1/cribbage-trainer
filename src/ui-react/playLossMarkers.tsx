import * as classes from "./PlayBotHand.module.css";
import { type Card, serializeCard } from "../game/Card";
import { type MouseEvent, useCallback, useState } from "react";
import type { ReviewedPlay } from "../game/policyReview";
import { formatCost } from "./playCostText";

// Reads its card from the marker, so that no handler is made during a render.
const openReviewedPlay = ({ currentTarget }: MouseEvent<HTMLElement>) => {
  const screen = currentTarget.closest("section") as Element;
  const play = screen.querySelector(
    `details[data-play="${currentTarget.getAttribute("data-marks")}"]`,
  ) as HTMLDetailsElement;
  const analysis = (play.parentElement as Element).closest(
    "details",
  ) as HTMLDetailsElement;
  const summary = play.querySelector("summary") as HTMLElement;
  analysis.open = true;
  play.open = true;
  summary.focus({ preventScroll: true });
  // At the top, so that what it opens is on screen below it.
  summary.scrollIntoView?.({ block: "start" });
};

// In COSTS_PER_POINT, keyed by serialized card.
export type LossMarks = ReadonlyMap<string, number>;

// A play with no cost, or none lost, has nothing to mark.
const lossesOf = (plays: readonly ReviewedPlay[]): LossMarks =>
  new Map(
    plays.flatMap((play) =>
      play.kind === "rated" && play.cost !== null && play.cost > 0
        ? [[serializeCard(play.card), play.cost] as const]
        : [],
    ),
  );

export const usePlayLosses = () => {
  const [reviewed, setReviewed] = useState<{
    readonly costs: LossMarks;
    readonly tryId: string;
  } | null>(null);
  const handleReviewed = useCallback(
    (plays: readonly ReviewedPlay[], tryId: string) => {
      setReviewed({ costs: lossesOf(plays), tryId });
    },
    [],
  );
  // The next deal has its own id, so an earlier hand's losses never mark it.
  const costsFor = (tryId: string) =>
    reviewed?.tryId === tryId ? reviewed.costs : null;
  return { costsFor, handleReviewed };
};

export const renderLossMarker = (
  { card, name }: { readonly card: Card; readonly name: string },
  marks: LossMarks | null,
) => {
  const cost = marks?.get(serializeCard(card));
  if (typeof cost === "undefined") {
    return null;
  }
  const lost = formatCost(cost);
  return (
    <button
      aria-label={`Lost ${lost} points playing ${name}: show in analysis`}
      className={classes.lossMarker}
      data-marks={serializeCard(card)}
      onClick={openReviewedPlay}
      type="button"
    >
      −{lost}
    </button>
  );
};
