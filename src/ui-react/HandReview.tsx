import * as classes from "./PlayBotHand.module.css";
import * as practiceClasses from "./PracticeDrillPanel.module.css";
import * as verdictClasses from "./ScoredPossibleKeepDiscards.module.css";
import type { BotHandResult, BotShardLookup } from "../game/botHand";
import { CARD_LABELS, serializeCard, serializeHand } from "../game/Card";
import {
  type MouseEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import {
  type PeggingReview,
  useDiscardReview,
  usePeggingReview,
} from "./useHandReview";
import {
  type PolicyOption,
  type ReviewedPlay,
  type UnratedReason,
  playerKeep,
} from "../game/policyReview";
import {
  type RatedPlay,
  describeDoubt,
  describeNever,
  formatCost,
  summarizeCosts,
  totalPeggingLoss,
} from "./playCostText";
import {
  type RecordedLosses,
  renderLoss,
  useRecentLosses,
} from "./recentLosses";
import {
  bestCards,
  renderFrequency,
  renderPlaySummary,
} from "./reviewedPlaySummary";
import { ignorePlayEvent, seatLabel } from "./playBotHandScreen";
import {
  inOrder,
  renderMarkedCard,
  renderMiniCards,
  renderToggledBreakdown,
} from "./playBotHandCounting";
import {
  removePlayFlag,
  serializeUrlAnalysisState,
} from "../ui/urlAnalysisState";
import { renderChoice, renderTable } from "./playPosition";
import { CostliestDiscards } from "./CostliestDiscards";
import { CostliestPlays } from "./CostliestPlays";
import type { DealtCard } from "../game/DealtCard";
import { POLICY_DENOMINATOR } from "../game/pegPolicyShard";
import type { PlayEvent } from "../ui/trackEvent";
import { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import type { SortOrder } from "../ui/SortOrder";
import { positionOf } from "../ui/costlyPlayPosition";
import { recordDiscardLoss } from "../ui/playLosses";
import { renderDiscardVerdict } from "./discardVerdict";
import { sortCards } from "../ui/sortCards";
import { useRecordCostlyDiscard } from "./useRecordCostlyDiscard";

// Takes the link itself, so that focus can come back to it.
export type OpenTrainer = (link: HTMLAnchorElement) => void;

interface HandReviewProps {
  readonly hand: BotHandResult;
  readonly lookup: BotShardLookup;
  readonly onLosses?: ((losses: RecordedLosses) => void) | null;
  readonly onOpenTrainer?: OpenTrainer | null;
  readonly reportEvent?: (...event: PlayEvent) => void;
  readonly sortOrder: SortOrder;
  readonly tryId: string;
}

const UNRATED_REASONS: Record<UnratedReason, string> = {
  "after-never": "it follows a play the bot never makes",
  missing: "the bot's policy has no entry here",
  unexpected: "the bot's policy does not lead here",
};

const renderDiscardSummary = ({
  best,
  diagnostics,
}: ReturnType<typeof useDiscardReview>) => {
  const { captionAriaLabel, chosenClassification, withinNoiseThreshold } =
    diagnostics;
  if (best === null) {
    return "discard not available";
  }
  if (chosenClassification === null) {
    return "best discard";
  }
  if (captionAriaLabel === null) {
    return "checking discard";
  }
  if (withinNoiseThreshold !== null) {
    return "discard within noise";
  }
  const { netLoss } = chosenClassification;
  return <>discard lost {renderLoss(netLoss)}</>;
};

const isNeverPlay = (play: ReviewedPlay) =>
  play.kind === "rated" && play.isNever;

const summarizePegging = (review: PeggingReview): string => {
  if (typeof review === "string") {
    return review === "loading" ? "checking pegging" : "pegging not available";
  }
  if (review.length === 0) {
    return "no pegging choices";
  }
  const costs = summarizeCosts(review);
  if (costs !== null) {
    return costs;
  }
  // Without costs, plays after the first such one are not rated, so there is never a second.
  if (review.some(isNeverPlay)) {
    return "1 play the bot never makes";
  }
  return review.every(({ kind }) => kind === "rated")
    ? "pegged as the bot might"
    : "some plays not rated";
};

const renderOption = ({ cost, frequency }: PolicyOption) => (
  <>
    {cost === null ? null : formatCost(cost)}
    {cost === null || frequency === null ? null : ", "}
    {frequency === null
      ? null
      : renderFrequency(frequency / POLICY_DENOMINATOR)}
  </>
);

// Cheapest first, then the bot's favorite.
const byMerit = (first: PolicyOption, second: PolicyOption) =>
  Number(first.cost) - Number(second.cost) ||
  Number(second.frequency) - Number(first.frequency);

const optionsLabel = ({ cost, frequency }: PolicyOption) => {
  if (cost === null) {
    return "How often the bot plays each";
  }
  return frequency === null
    ? "Points each costs"
    : "Points each costs, then how often the bot plays it";
};

const renderDoubt = (cost: number) => {
  const doubt = describeDoubt(cost);
  return doubt === null ? null : (
    <p>
      <strong>{doubt}</strong>
    </p>
  );
};

const renderPlayRating = (play: ReviewedPlay) => {
  if (play.kind !== "rated") {
    return <p>Not rated: {UNRATED_REASONS[play.kind]}.</p>;
  }
  const options = [...play.options].sort(byMerit);
  const chips = options.map((option) => (
    <li
      className={`${classes.item}${option.rank === play.card.rank ? ` ${classes.mine} ${classes.chosen}` : ""}`}
      key={option.rank}
    >
      {CARD_LABELS.at(option.rank)}: {renderOption(option)}
    </li>
  ));
  return (
    <>
      {play.cost === null ? null : renderDoubt(play.cost)}
      {play.isNever ? (
        <p>
          <strong>{describeNever(play)}</strong>
          {play.cost === null
            ? null
            : " Your play may cost more than shown, because the bot may answer it badly."}
        </p>
      ) : null}
      <ul
        aria-label={optionsLabel(options.at(0) as PolicyOption)}
        className={classes.list}
      >
        {chips}
      </ul>
    </>
  );
};

const OVER_31 = { className: classes.blocked, spoken: "(would pass 31)" };

interface Dealt {
  readonly keep: string;
  readonly seat: "dealer" | "pone";
}

const renderPlayDetail = (
  play: ReviewedPlay,
  { keep, seat }: Dealt,
  sortOrder: SortOrder,
) => {
  const held = inOrder(play.held, sortOrder);
  return (
    <div className={classes.parts}>
      {renderTable(
        positionOf({
          before: serializeHand(play.before),
          keep,
          played: serializeCard(play.card),
          seat,
        }),
      )}
      {renderChoice({
        // Empty unless the play cost something, as only then is there a better one.
        best:
          play.kind === "rated" && Number(play.cost) > 0
            ? bestCards(play, sortOrder)
            : [],
        count: play.count,
        held: held.map((card) =>
          renderMarkedCard(
            card,
            play.legal.includes(card.rank) ? null : OVER_31,
          ),
        ),
        played: play.card,
      })}
      {play.held.every(({ rank }) => play.legal.includes(rank)) ? null : (
        <p aria-hidden="true">Crossed out: would pass 31.</p>
      )}
      {renderPlayRating(play)}
    </div>
  );
};

// It has no name, so opening one play leaves the others as they were.
const renderPlay = (play: ReviewedPlay, dealt: Dealt, sortOrder: SortOrder) => (
  <li key={serializeCard(play.card)}>
    <details className={classes.breakdown}>
      {renderPlaySummary(play, sortOrder)}
      {renderPlayDetail(play, dealt, sortOrder)}
    </details>
  </li>
);

const renderLegend = (rated: readonly RatedPlay[], hasCosts: boolean) => (
  <p>
    {hasCosts
      ? "Each card shows the points it costs on average against this bot, then how often the bot plays it."
      : "Each card shows how often the bot plays it. That is not a cost in points: costs are not available for this hand."}
    {rated.some(({ options }) => options.at(0)?.frequency === null)
      ? " Once you make a play the bot never makes, your later plays show only costs."
      : null}
  </p>
);

// It has no name, as sharing the rows' own would close the review around it.
const renderExplanation = (rated: readonly RatedPlay[], hasCosts: boolean) => (
  <details className={classes.breakdown}>
    <summary>How these figures are worked out</summary>
    <div className={classes.parts}>
      {renderLegend(rated, hasCosts)}
      {hasCosts ? (
        <p>
          A cost is the pegging margin (your points minus the bot&rsquo;s) that
          a card gives up against the best card, to the nearest 0.01 point, if
          you then play as well as possible. It averages over the hands the bot
          may hold and leaves out your discards and the starter, so a small cost
          may not hold for your exact hand. It is against this bot, not a
          perfect player. A card the bot never plays can look cheaper than it
          is, because the bot may answer it badly. &ldquo;Pegging lost&rdquo;
          adds up the costs of your plays.
        </p>
      ) : null}
      <p>
        Percentages are how often the bot&rsquo;s policy plays each rank,
        holding your four cards after the same plays. It does not see your
        discards or the starter.
      </p>
    </div>
  </details>
);

const renderPlays = (
  plays: readonly ReviewedPlay[],
  dealt: Dealt,
  sortOrder: SortOrder,
) => {
  const rated = plays.filter((play) => play.kind === "rated");
  const hasCosts = summarizeCosts(plays) !== null;
  return (
    <>
      <ol className={classes.parts}>
        {plays.map((play) => renderPlay(play, dealt, sortOrder))}
      </ol>
      {rated.length === 0 ? null : renderExplanation(rated, hasCosts)}
    </>
  );
};

const MIDDLE_BUTTON = 1;

const opensElsewhere = (event: MouseEvent) =>
  event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

export function HandReview({
  hand,
  lookup,
  onLosses = null,
  onOpenTrainer = null,
  reportEvent = ignorePlayEvent,
  sortOrder,
  tryId,
}: HandReviewProps) {
  const discardReview = useDiscardReview(hand);
  const { analysisRef, failureId, handleRetry, retryButtonRef, review } =
    usePeggingReview(hand, lookup, tryId);
  const { best, cribRole, dealtCards, diagnostics, kept, thrown } =
    discardReview;
  const { captionAriaLabel, chosenClassification } = diagnostics;
  useRecordCostlyDiscard(hand, discardReview, tryId);

  const discardLoss =
    best === null ? null : (chosenClassification?.netLoss ?? 0);
  useEffect(() => {
    if (discardLoss !== null) {
      recordDiscardLoss(tryId, discardLoss);
    }
  }, [discardLoss, tryId]);
  const losses = useMemo(
    () =>
      discardLoss === null || review === "loading"
        ? null
        : {
            discard: discardLoss,
            id: tryId,
            pegging: review === "unavailable" ? null : totalPeggingLoss(review),
          },
    [discardLoss, review, tryId],
  );
  const recentHands = useRecentLosses(losses);
  useEffect(() => {
    if (losses !== null) {
      onLosses?.(recentHands);
    }
  }, [losses, onLosses, recentHands]);

  const renderSplit = (
    [keepVerb, keep]: readonly [string, readonly DealtCard[]],
    [throwVerb, away]: readonly [string, readonly DealtCard[]],
  ) => (
    <>
      <span className={classes.together}>
        {keepVerb} {renderMiniCards(sortCards(keep, sortOrder))},
      </span>{" "}
      <span className={classes.together}>
        {throwVerb} {renderMiniCards(sortCards(away, sortOrder))}
      </span>
    </>
  );
  const reportUse = useCallback(
    (name: "play_review_opened" | "play_trainer_opened") =>
      reportEvent(name, { seat: seatLabel(hand.playerSeat), tryId }),
    [hand, reportEvent, tryId],
  );
  const handleToggle = ({
    currentTarget,
    target,
  }: SyntheticEvent<HTMLDetailsElement>) => {
    // The plays and the explanation inside send their own toggles here too.
    if (target === currentTarget && currentTarget.open) {
      reportUse("play_review_opened");
    }
  };
  // Another tab opens its own copy of the page, so only a plain click is taken over.
  const handleOpenTrainer = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      reportUse("play_trainer_opened");
      if (onOpenTrainer !== null && !opensElsewhere(event)) {
        event.preventDefault();
        onOpenTrainer(event.currentTarget);
      }
    },
    [onOpenTrainer, reportUse],
  );
  // A middle click never reaches onClick, and a right click arrives here too.
  const handleAuxClick = useCallback(
    (event: MouseEvent) => {
      if (event.button === MIDDLE_BUTTON) {
        reportUse("play_trainer_opened");
      }
    },
    [reportUse],
  );
  const renderTrainerLink = () => (
    <a
      className={classes.trainerLink}
      href={serializeUrlAnalysisState(removePlayFlag(window.location.search), {
        cribRole,
        dealtCards,
        scoreSortKey: ScoredKeepDiscardSortKey.ExpectedNetPoints,
        sortOrder,
      })}
      onAuxClick={handleAuxClick}
      onClick={handleOpenTrainer}
    >
      Compare every discard in the discard trainer
    </a>
  );
  const renderDiscard = () => (
    <>
      <h4>Discard</h4>
      <div>You {renderSplit(["kept", kept], ["threw", thrown])}</div>
      {best !== null && chosenClassification !== null ? (
        <div>
          Best by the app&rsquo;s tables:{" "}
          {renderSplit(["keep", best.keep], ["throw", best.discard])}
        </div>
      ) : null}
      {captionAriaLabel === null ? null : (
        <div
          aria-label={captionAriaLabel}
          className={verdictClasses.diagnosticCaption}
          role="group"
        >
          {renderDiscardVerdict(diagnostics)}
        </div>
      )}
      {renderTrainerLink()}
    </>
  );

  const renderPegging = () => {
    if (review === "loading") {
      return <p>Loading the bot&rsquo;s policy…</p>;
    }
    if (review === "unavailable") {
      return (
        <>
          <p id={failureId}>The bot&rsquo;s policy is not available.</p>
          <button
            aria-describedby={failureId}
            className={`${practiceClasses.primary} ${classes.action}`}
            onClick={handleRetry}
            ref={retryButtonRef}
            type="button"
          >
            Try again
          </button>
        </>
      );
    }
    return review.length === 0 ? (
      <p>Each of your plays was forced.</p>
    ) : (
      renderPlays(
        review,
        {
          keep: serializeHand(playerKeep(hand)),
          seat: seatLabel(hand.playerSeat),
        },
        sortOrder,
      )
    );
  };

  return renderToggledBreakdown(
    <>
      Analysis: {renderDiscardSummary(discardReview)},{" "}
      {summarizePegging(review)}
    </>,
    <>
      <section aria-label="Discard">{renderDiscard()}</section>
      <section
        aria-label="Pegging choices"
        ref={typeof review === "object" ? analysisRef : null}
      >
        <h4>Pegging</h4>
        {renderPegging()}
      </section>
      {/* Shown once this hand is rated or cannot be, so an open list is not left without it. */}
      {review === "loading" ? null : (
        <>
          <CostliestDiscards sortOrder={sortOrder} />
          <CostliestPlays sortOrder={sortOrder} />
        </>
      )}
    </>,
    { extraClass: classes.review, onToggle: handleToggle },
  );
}

HandReview.defaultProps = {
  onLosses: null,
  onOpenTrainer: null,
  reportEvent: ignorePlayEvent,
};
