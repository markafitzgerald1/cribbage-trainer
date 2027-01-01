import * as classes from "./PlayBotHand.module.css";
import { CARD_LABELS, type Card, serializeCard } from "../game/Card";
import { Fragment, type MouseEvent, useCallback, useState } from "react";
import { formatCost, hasSharedBest } from "./playCostText";
import type { ReviewedPlay } from "../game/policyReview";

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

const conjunction = new Intl.ListFormat("en", { type: "conjunction" });

type Mark =
  // In COSTS_PER_POINT.
  | { readonly cost: number }
  // The other ranks that cost nothing either.
  | { readonly level: readonly string[] };

// Keyed by serialized card.
export type PlayMarks = ReadonlyMap<string, Mark>;

// A play with no cost, or that was the one best card, has nothing to mark.
const markOf = (play: ReviewedPlay): Mark | null => {
  if (play.kind !== "rated" || play.cost === null) {
    return null;
  }
  if (play.cost > 0) {
    return { cost: play.cost };
  }
  return hasSharedBest(play.options)
    ? {
        level: play.options
          .filter(({ cost, rank }) => cost === 0 && rank !== play.card.rank)
          .map(({ rank }) => String(CARD_LABELS.at(rank))),
      }
    : null;
};

const marksOf = (plays: readonly ReviewedPlay[]): PlayMarks =>
  new Map(
    plays.flatMap((play) => {
      const mark = markOf(play);
      return mark === null ? [] : [[serializeCard(play.card), mark] as const];
    }),
  );

export const usePlayMarks = () => {
  const [reviewed, setReviewed] = useState<{
    readonly marks: PlayMarks;
    readonly tryId: string;
  } | null>(null);
  const handleReviewed = useCallback(
    (plays: readonly ReviewedPlay[], tryId: string) => {
      setReviewed({ marks: marksOf(plays), tryId });
    },
    [],
  );
  // The next deal has its own id, so an earlier hand's figures never mark it.
  const marksFor = (tryId: string) =>
    reviewed?.tryId === tryId ? reviewed.marks : null;
  return { handleReviewed, marksFor };
};

// Each rank may start a new line, as three of them are wider than a card.
const renderRanks = (ranks: readonly string[]) =>
  ranks.map((rank, index) => (
    <Fragment key={rank}>
      {index === 0 ? (
        "="
      ) : (
        <>
          ,<wbr />
        </>
      )}
      {rank}
    </Fragment>
  ));

const describeMark = (mark: Mark, name: string) => {
  if ("cost" in mark) {
    return `Lost ${formatCost(mark.cost)} points playing ${name}`;
  }
  const verb = mark.level.length === 1 ? "was" : "were";
  return `${conjunction.format(mark.level)} ${verb} level with your play of ${name}`;
};

export const renderPlayMarker = (
  { card, name }: { readonly card: Card; readonly name: string },
  marks: PlayMarks | null,
) => {
  const mark = marks?.get(serializeCard(card));
  if (typeof mark === "undefined") {
    return null;
  }
  return (
    <button
      aria-label={`${describeMark(mark, name)}: show in analysis`}
      className={`${classes.playMarker}${"level" in mark ? ` ${classes.level}` : ""}`}
      data-marks={serializeCard(card)}
      onClick={openReviewedPlay}
      type="button"
    >
      {"cost" in mark ? `−${formatCost(mark.cost)}` : renderRanks(mark.level)}
    </button>
  );
};
