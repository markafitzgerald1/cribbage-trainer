import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import type { PolicyOption, ReviewedPlay } from "../game/policyReview";
import { type RatedPlay, formatCost, hasSharedBest } from "./playCostText";
import { formatShare, formatSpokenShare } from "./openingPlaysText";
import { inOrder, renderMiniCards } from "./playBotHandCounting";
import { POLICY_DENOMINATOR } from "../game/pegPolicyShard";
import type { SortOrder } from "../ui/SortOrder";
import { serializeCard } from "../game/Card";

// Screen readers may skip a bare "<" or ">", so those two are spelled out.
export const renderFrequency = (share: number) => {
  const shown = share === 0 ? "0%" : formatShare(share);
  return /^\d/u.test(shown) ? (
    shown
  ) : (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className={trainerClasses.visuallyHidden}>
        {formatSpokenShare(share)}
      </span>
    </>
  );
};

export const bestCards = ({ held, options }: RatedPlay, sortOrder: SortOrder) =>
  inOrder(held, sortOrder).filter((card) =>
    options.some(({ cost, rank }) => cost === 0 && rank === card.rank),
  );

const renderBestCards = (play: RatedPlay, sortOrder: SortOrder) =>
  bestCards(play, sortOrder).map((card, index) => (
    <span key={serializeCard(card)}>
      {index === 0 ? null : " or "}
      {renderMiniCards([card])}
    </span>
  ));

const renderOutcome = (play: ReviewedPlay, sortOrder: SortOrder) => {
  if (play.kind !== "rated") {
    return "not rated";
  }
  if (play.isNever && play.cost === null) {
    return "the bot never plays it";
  }
  if (play.cost === null) {
    const { frequency } = play.options.find(
      ({ rank }) => rank === play.card.rank,
    ) as PolicyOption;
    return (
      <>
        the bot plays it{" "}
        {renderFrequency(Number(frequency) / POLICY_DENOMINATOR)}
      </>
    );
  }
  if (play.cost === 0) {
    return hasSharedBest(play.options) ? "level with the best" : "best";
  }
  return (
    <>
      lost {formatCost(play.cost)}, best {renderBestCards(play, sortOrder)}
    </>
  );
};

export const renderPlaySummary = (play: ReviewedPlay, sortOrder: SortOrder) => (
  <summary>
    <span className={classes.pair}>
      {play.count === 0 ? "Led " : null}
      {renderMiniCards([play.card])}
      {play.count === 0 ? null : ` at count ${play.count}`}:
    </span>{" "}
    <span className={classes.together}>{renderOutcome(play, sortOrder)}</span>
  </summary>
);

// Without costs, a play the bot never makes is the only sign of a mistake.
export const isWorthReading = (play: ReviewedPlay) =>
  play.kind === "rated" && (play.cost === null ? play.isNever : play.cost > 0);
