import * as classes from "./PlayBotHand.module.css";
import { CARD_LABELS, type Card, serializeCard } from "../game/Card";
import { type MouseEvent, useCallback, useState } from "react";
import { type RatedPlay, formatCost, hasSharedBest } from "./playCostText";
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

// The most characters that fit under a card at each size of type.
const FIRST_LINE_FIT = 5;
const BEST_LINE_FIT = 6;
// A best list longer than this goes under its heading.
const LINE_LENGTH = 8;
const disjunction = new Intl.ListFormat("en", { type: "disjunction" });
const conjunction = new Intl.ListFormat("en", { type: "conjunction" });

type Mark =
  // The cost is in COSTS_PER_POINT.
  | { readonly best: readonly string[]; readonly cost: number }
  // The other ranks that cost nothing either.
  | { readonly level: readonly string[] };

// Keyed by serialized card.
export type PlayMarks = ReadonlyMap<string, Mark>;

const freeRanks = ({ card, options }: RatedPlay) =>
  options
    .filter(({ cost, rank }) => cost === 0 && rank !== card.rank)
    .map(({ rank }) => String(CARD_LABELS.at(rank)));

// A play with no cost, or that was the one best card, has nothing to mark.
const markOf = (play: ReviewedPlay): Mark | null => {
  if (play.kind !== "rated" || play.cost === null) {
    return null;
  }
  if (play.cost > 0) {
    return { best: freeRanks(play), cost: play.cost };
  }
  return hasSharedBest(play.options) ? { level: freeRanks(play) } : null;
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

const describeMark = (mark: Mark, name: string) => {
  if ("cost" in mark) {
    const best = disjunction.format(mark.best);
    return `Lost ${formatCost(mark.cost)} points playing ${name}, the best was ${best}`;
  }
  const verb = mark.level.length === 1 ? "was" : "were";
  return `${conjunction.format(mark.level)} ${verb} level with your play of ${name}`;
};

const bestLine = (best: readonly string[]) => `best ${best.join()}`;

const isTall = (best: readonly string[]) => bestLine(best).length > LINE_LENGTH;

const renderLoss = ({ best, cost }: Extract<Mark, { cost: number }>) => (
  <>
    −{formatCost(cost)}
    <small
      className={
        bestLine(best).length > BEST_LINE_FIT
          ? `${classes.best} ${classes.long}`
          : classes.best
      }
    >
      {isTall(best) ? (
        <>
          best
          <br />
        </>
      ) : (
        "best "
      )}
      {best.join()}
    </small>
  </>
);

const firstLine = (mark: Mark) =>
  "cost" in mark ? `−${formatCost(mark.cost)}` : `=${mark.level.join()}`;

const classNames = (mark: Mark) => {
  // A ten takes the room of two digits in a list of ranks.
  const text = firstLine(mark);
  const long =
    text.length > FIRST_LINE_FIT || ("level" in mark && text.includes("10"));
  const size = long ? ` ${classes.long}` : "";
  if ("cost" in mark) {
    const height = isTall(mark.best) ? ` ${classes.tall}` : "";
    return `${classes.playMarker}${size}${height}`;
  }
  return `${classes.playMarker} ${classes.level}${size}`;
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
      className={classNames(mark)}
      data-marks={serializeCard(card)}
      onClick={openReviewedPlay}
      type="button"
    >
      {"cost" in mark ? renderLoss(mark) : firstLine(mark)}
    </button>
  );
};
