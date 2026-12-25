import * as classes from "./ScoredPossibleKeepDiscard.module.css";
import * as parentClasses from "./ScoredPossibleKeepDiscards.module.css";
import {
  EXPECTED_POINTS_FRACTION_DIGITS,
  type MistakeClassification,
  formatAccessibleNetLoss,
} from "../analysis/classifyMistake";
import { SCORE_COLUMN_NAMES, formatSpokenRanks } from "./analysisSpeech";
import { useCallback, useId, useState } from "react";
import type { Card } from "../game/Card";
import { CribRole } from "../game/expectedCribPoints";
import { PossibleHand } from "./PossibleHand";
import type { ScoredKeepDiscard } from "../analysis/analysis";
import { ScoredPossibleKeepDiscardExpandedRow } from "./ScoredPossibleKeepDiscardExpandedRow";
import { SortOrder } from "../ui/SortOrder";
import { expectedHandAndCribPoints } from "../analysis/compareByExpectedScoreDescending";
import { sortCards } from "../ui/sortCards";
import { spokenValue } from "./ScoredPossibleKeepDiscardExpandedRow.module.css";

export type DiscardHighlightTier = "chosen" | "equal-best" | "none";

export interface ScoredPossibleKeepDiscardProps {
  readonly classification?: MistakeClassification | null;
  readonly cribRole: CribRole;
  /** Forwarded to the expanded breakdown; null while unavailable. */
  readonly cribUncertainty?: number | null;
  readonly descriptionId?: string | null;
  readonly highlightTier: DiscardHighlightTier;
  readonly isEarlierChoice?: boolean;
  /** True when the chosen row's loss is within simulation noise (#774). */
  readonly isWithinNoise?: boolean | null;
  /** Forwarded to the expanded breakdown; null while unavailable. */
  readonly playUncertainty?: number | null;
  readonly optionCount: number;
  readonly rowIndex: number;
  readonly scoredKeepDiscard: ScoredKeepDiscard<
    Card & { readonly dealOrder: number }
  >;
  readonly sortOrder: SortOrder;
}

const PROGRAMMATIC_FOCUS_TAB_INDEX = -1;
const ROW_STRIPE_DIVISOR = 2;
/*
 * The U+2212 minus sign matches the "+" advance width with tabular figures,
 * so signed columns stay aligned (the ASCII hyphen-minus is narrower).
 */
const MINUS_SIGN = "−";

const toRoundedForDisplay = (points: number): number =>
  Number(points.toFixed(EXPECTED_POINTS_FRACTION_DIGITS));

const toAlignedFixed = (points: number): string =>
  toRoundedForDisplay(points)
    .toFixed(EXPECTED_POINTS_FRACTION_DIGITS)
    .replace("-", MINUS_SIGN);

// The score columns are sized for five glyphs, such as "−4.91".
const WIDEST_PLAIN_LENGTH = 5;

// Only the sign and digits before the point condense, so the decimal points stay in line.
const condenseWideValue = (text: string) => {
  if (text.length <= WIDEST_PLAIN_LENGTH) {
    return text;
  }
  const pointIndex = text.indexOf(".");
  return (
    <>
      <span className={classes.wideInteger}>{text.slice(0, pointIndex)}</span>
      {text.slice(pointIndex)}
    </>
  );
};

const getTierClass = (tier: DiscardHighlightTier): string => {
  if (tier === "chosen") {
    return classes.highlighted;
  }
  if (tier === "equal-best") {
    return classes.equalBest;
  }
  return "";
};

export interface GetRowTitleOptions {
  readonly classification?: MistakeClassification | null | undefined;
  readonly isEarlierChoice?: boolean | undefined;
  readonly isWithinNoise?: boolean | undefined;
}

export const getRowTitle = (
  tier: DiscardHighlightTier,
  options: GetRowTitleOptions = {},
): string | undefined => {
  const {
    classification = null,
    isEarlierChoice = false,
    isWithinNoise = false,
  } = options;
  if (tier === "chosen") {
    const earlierSuffix = isEarlierChoice ? ", also earlier drill discard" : "";
    if (classification) {
      const loss = formatAccessibleNetLoss(classification.netLoss);
      const verdict = isWithinNoise
        ? ", within simulation noise, approximate"
        : "";
      return `Chosen discard (${loss} pts lost${verdict}${earlierSuffix}): ${classification.accessibleLabel}`;
    }
    return isEarlierChoice
      ? "Optimal discard (also earlier drill discard)"
      : "Optimal discard";
  }
  if (isEarlierChoice) {
    if (tier === "equal-best") {
      return "Equal-best discard (also earlier drill discard)";
    }
    return "Earlier drill discard";
  }
  if (tier === "equal-best") {
    return "Equal-best discard";
  }
  // eslint-disable-next-line no-undefined
  return undefined;
};

const getEarlierChoicePrefix = (
  tier: DiscardHighlightTier,
  isEarlierChoice?: boolean,
): string | null => {
  if (!isEarlierChoice) {
    return null;
  }
  if (tier === "chosen") {
    return "Chosen discard matching earlier drill mistake. ";
  }
  return "Earlier drill discard. ";
};

const formatSpokenCards = (
  cards: ScoredPossibleKeepDiscardProps["scoredKeepDiscard"]["keep"],
  sortOrder: SortOrder,
): string =>
  sortCards(cards, sortOrder)
    .map(({ rank, suit }) => formatSpokenRanks([rank], [suit]))
    .join(", ");

const formatSpokenPoints = (points: number, signed = false): string => {
  const rounded = toRoundedForDisplay(points);
  const magnitude = Math.abs(rounded).toFixed(EXPECTED_POINTS_FRACTION_DIGITS);
  if (rounded < 0) {
    return `minus ${magnitude}`;
  }
  return signed && rounded > 0 ? `plus ${magnitude}` : magnitude;
};

const formatDiscardLabel = (
  discard: ScoredPossibleKeepDiscardProps["scoredKeepDiscard"]["discard"],
): string =>
  sortCards(discard, SortOrder.Descending)
    .map(({ rankLabel, suit }) => `${rankLabel}${suit}`)
    .join(" ");

/*
 * The sign follows the rounded value rather than the raw one, so a quantity
 * that displays as zero displays as a plain "0.00": a leading "+" would claim
 * a gain the digits on screen do not show. Reachable from the shipped table
 * rather than hypothetical - keeping A 9 J K as dealer has an expected play
 * delta of 0.0017, which rendered as "+0.00".
 */
const formatSignedExpectedPoints = (points: number): string => {
  const formatted = toAlignedFixed(points);

  return toRoundedForDisplay(points) > 0 ? `+${formatted}` : formatted;
};

export function ScoredPossibleKeepDiscard({
  classification,
  scoredKeepDiscard,
  cribRole,
  cribUncertainty,
  descriptionId,
  highlightTier,
  isEarlierChoice,
  isWithinNoise,
  playUncertainty,
  optionCount,
  sortOrder,
  rowIndex,
}: ScoredPossibleKeepDiscardProps) {
  const {
    keep,
    discard,
    expectedHandPoints,
    expectedNetPoints,
    expectedPlayPoints,
    signedExpectedCribPoints,
  } = scoredKeepDiscard;
  const discardLabel = formatDiscardLabel(discard);
  const summaryId = useId();
  const [isExpanded, setIsExpanded] = useState(false);

  const handleRowClick = useCallback(() => {
    setIsExpanded((expanded) => !expanded);
  }, []);

  const handleExpandButtonClick = useCallback(
    (event: { readonly stopPropagation: () => void }) => {
      event.stopPropagation();
      handleRowClick();
    },
    [handleRowClick],
  );

  const handAndCribPoints = expectedHandAndCribPoints(scoredKeepDiscard);
  const earlierChoiceCue = getEarlierChoicePrefix(
    highlightTier,
    isEarlierChoice,
  );
  const rowSummary =
    `Option ${rowIndex + 1} of ${optionCount}. ${earlierChoiceCue ?? ""}Keep ${formatSpokenCards(keep, sortOrder)}. Discard ${formatSpokenCards(discard, sortOrder)}. ` +
    `Hand ${formatSpokenPoints(expectedHandPoints)}, crib ${formatSpokenPoints(signedExpectedCribPoints, true)}, ` +
    `hand plus crib ${formatSpokenPoints(handAndCribPoints)}, pegging ${formatSpokenPoints(expectedPlayPoints.delta, true)}, ` +
    `net ${formatSpokenPoints(expectedNetPoints)} points.`;
  const describedBy = descriptionId?.trim();
  const rowStripeClass =
    rowIndex % ROW_STRIPE_DIVISOR === 0
      ? parentClasses.oddRow
      : parentClasses.evenRow;
  const tierClass = getTierClass(highlightTier);
  const rowTitle = getRowTitle(highlightTier, {
    classification,
    isEarlierChoice,
    isWithinNoise: isWithinNoise === true,
  });
  const getEarlierClass = (): string => {
    if (!isEarlierChoice) {
      return "";
    }
    return highlightTier === "chosen"
      ? classes.earlierAndChosen
      : classes.earlierChoice;
  };
  const earlierClass = getEarlierClass();
  const rowClassName =
    `${classes.scoredPossibleKeepDiscard} ${rowStripeClass} ${tierClass} ${earlierClass} ${classes.clickable}`.trim();

  const renderHandDiscardCell = () => (
    <span className={classes.handDiscardCell}>
      <PossibleHand
        dealtCards={keep}
        sortOrder={sortOrder}
      />
      <span
        aria-hidden="true"
        className={classes.discardGroup}
      >
        (
        <PossibleHand
          dealtCards={discard}
          sortOrder={sortOrder}
        />
        )
      </span>
      <button
        aria-expanded={isExpanded}
        aria-label={
          isExpanded
            ? `Collapse analysis for discard ${discardLabel}`
            : `Expand analysis for discard ${discardLabel}`
        }
        // Screen readers land on this arrow, so it speaks the whole option first.
        aria-labelledby={`${summaryId} ${summaryId}-arrow`}
        className={`${classes.expandIndicator} ${
          isExpanded ? classes.expandIndicatorExpanded : ""
        }`}
        id={`${summaryId}-arrow`}
        onClick={handleExpandButtonClick}
        type="button"
      >
        ▸
      </button>
    </span>
  );

  const renderScoreCell = (column: string, points: number, signed = false) => (
    <td
      className={
        column === SCORE_COLUMN_NAMES.net
          ? classes.netScoreCell
          : classes.scoreCell
      }
    >
      <div>
        <span aria-hidden="true">
          {condenseWideValue(
            signed
              ? formatSignedExpectedPoints(points)
              : toAlignedFixed(points),
          )}
        </span>
        <span className={spokenValue}>
          {`${column} ${formatSpokenPoints(points, signed)}`}
        </span>
      </div>
    </td>
  );

  const renderHandCell = () => (
    <td
      aria-describedby={describedBy}
      aria-labelledby={summaryId}
    >
      <div>
        {renderHandDiscardCell()}
        <span
          className={spokenValue}
          id={summaryId}
        >
          {rowSummary}
        </span>
      </div>
    </td>
  );

  return (
    <>
      <tr
        aria-describedby={describedBy}
        aria-label={earlierChoiceCue?.trim() ?? "Discard option"}
        className={rowClassName}
        data-highlight-tier={highlightTier}
        data-is-earlier-choice={
          isEarlierChoice
            ? "true"
            : // eslint-disable-next-line no-undefined
              undefined
        }
        id={
          isEarlierChoice
            ? "drill-earlier-choice-row"
            : // eslint-disable-next-line no-undefined
              undefined
        }
        onClick={handleRowClick}
        tabIndex={
          isEarlierChoice
            ? PROGRAMMATIC_FOCUS_TAB_INDEX
            : // eslint-disable-next-line no-undefined
              undefined
        }
        title={rowTitle}
      >
        {renderHandCell()}
        {renderScoreCell(SCORE_COLUMN_NAMES.hand, expectedHandPoints)}
        {renderScoreCell(
          SCORE_COLUMN_NAMES.crib,
          signedExpectedCribPoints,
          true,
        )}
        {renderScoreCell(SCORE_COLUMN_NAMES.show, handAndCribPoints)}
        {renderScoreCell(
          SCORE_COLUMN_NAMES.play,
          expectedPlayPoints.delta,
          true,
        )}
        {renderScoreCell(SCORE_COLUMN_NAMES.net, expectedNetPoints)}
      </tr>
      {isExpanded ? (
        <ScoredPossibleKeepDiscardExpandedRow
          cribRole={cribRole}
          cribUncertainty={cribUncertainty ?? null}
          playUncertainty={playUncertainty ?? null}
          scoredKeepDiscard={scoredKeepDiscard}
          sortOrder={sortOrder}
        />
      ) : null}
    </>
  );
}

ScoredPossibleKeepDiscard.defaultProps = {
  classification: null,
  cribUncertainty: null,
  descriptionId: null,
  isEarlierChoice: false,
  isWithinNoise: null,
  playUncertainty: null,
};
