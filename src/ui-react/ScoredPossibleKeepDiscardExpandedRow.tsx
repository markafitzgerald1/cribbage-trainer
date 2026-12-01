import * as classes from "./ScoredPossibleKeepDiscardExpandedRow.module.css";
import { type Card, Rank, type Suit } from "../game/Card";
import { type Category, createCribCategories } from "./expandedRowCategories";
import {
  CribRole,
  type ExpectedCribStarterSuitRelationPoints,
  STARTER_RANKS,
  type StarterRank,
} from "../game/expectedCribPoints";
import { type CutResult, groupCutsByResults } from "./groupCutsByResults";
import {
  EXPECTED_PLAY_CATEGORY_LABELS,
  getExpectedPlayBreakdownRows,
} from "./getExpectedPlayBreakdownRows";
import { type ReactNode, useCallback, useState } from "react";
import type {
  ScoredKeepDiscard,
  SignedExpectedCribStarterPoints,
} from "../analysis/analysis";
import { formatBreakdownValueName, formatSpokenRanks } from "./analysisSpeech";
import { CardLabel } from "./CardLabel";
import { CutResultRow } from "./CutResultRow";
import { OpeningPlays } from "./OpeningPlays";
import { SortOrder } from "../ui/SortOrder";
import { renderUncertaintyFigure } from "./UncertaintyFigureText";

const DECIMAL_PLACES = 2;
const ZERO_AVERAGE = "0.00";

interface RenderBreakdownRowOptions {
  readonly ariaExpanded?: boolean;
  readonly className?: string;
  readonly decimalPlaces: number;
  readonly key?: string;
  readonly label?: ReactNode;
  readonly onClick?: () => void;
  readonly rowCategories: readonly Category[];
  readonly rowName: string;
}

interface SummaryLabelOptions {
  readonly content: ReactNode;
  readonly isExpanded: boolean;
}

const starterRankToRank = (starterRank: StarterRank): Rank =>
  STARTER_RANKS.indexOf(starterRank) as Rank;

const cribStarterName = (
  starterRank: StarterRank,
  suits: readonly Suit[] = [],
) =>
  `Crib starter ${formatSpokenRanks([starterRankToRank(starterRank)], suits)}`;

const renderExpandIndicator = (isExpanded: boolean) => (
  <span
    className={`${classes.expandIndicator} ${
      isExpanded ? classes.expandIndicatorExpanded : ""
    }`}
  >
    ▸
  </span>
);

const renderSummaryLabel = ({ content, isExpanded }: SummaryLabelOptions) => (
  <div
    aria-hidden="true"
    className={classes.summaryLabel}
  >
    <span className={classes.summaryLabelContent}>
      {content}
      {renderExpandIndicator(isExpanded)}
    </span>
  </div>
);

function getCutResultKey(result: CutResult): string {
  const cutsKey = result.cuts
    .map(
      (item) =>
        `${item.rank}:${item.isAllRemaining ? "all" : item.suits.join(",")}`,
    )
    .join("|");

  return [
    cutsKey,
    result.fifteensPoints,
    result.pairsPoints,
    result.runsPoints,
    result.flushesPoints,
    result.nobsPoints,
    result.totalPoints,
  ].join(":");
}

/*
 * The vendored play table's model (#908): both seats peg with the solved CFR
 * policy, by rank. vendoredTables.test.mjs fails if a refreshed sidecar says
 * the table was measured another way, so this line is reviewed with it.
 */
const PLAY_ASSUMPTION = "Assumes both players peg near-optimally";

export interface ScoredPossibleKeepDiscardExpandedRowProps {
  /*
   * Null while the deferred sidecar is still in flight, and after one that
   * never arrived or was rejected. Means-only analysis is complete without
   * it, so nothing here waits on or degrades without the bound.
   */
  readonly cribUncertainty?: number | null;
  /*
   * The published standard error of this hand's expected pegging difference,
   * or null while unavailable. It is a direct lookup rather than a
   * combination, so it carries none of the crib bound's dependence
   * reasoning - see src/analysis/playDeltaStandardError.ts.
   */
  readonly playUncertainty?: number | null;
  readonly scoredKeepDiscard: ScoredKeepDiscard<Card>;
  readonly sortOrder: SortOrder;
  readonly cribRole: CribRole;
}

const hasRemainingStarters = (starterPoints: SignedExpectedCribStarterPoints) =>
  starterPoints.remainingStarterCount > 0;

const renderNumericValue = (
  value: number | undefined,
  decimalPlaces: number,
) => {
  if (typeof value === "undefined") {
    return <span className={classes.muted}>—</span>;
  }

  const formatted = value.toFixed(decimalPlaces);

  if (formatted === ZERO_AVERAGE || formatted === "0") {
    return <span className={classes.muted}>—</span>;
  }

  return formatted;
};

const renderCategoryValue = (cat: Category, decimalPlaces: number) =>
  cat.notApplicable ? (
    <span
      className={classes.notApplicable}
      title="Not applicable before starter"
    >
      X
    </span>
  ) : (
    renderNumericValue(cat.value, decimalPlaces)
  );

const renderBreakdownValue = (
  cat: Category,
  decimalPlaces: number,
  rowName: string,
) => (
  <div
    className={
      cat.label === "Total" ? classes.summaryTotal : classes.summaryValue
    }
    key={cat.label}
  >
    <div aria-hidden="true">
      {renderCategoryValue(cat, decimalPlaces)}
      {renderUncertaintyFigure(cat.uncertainty, decimalPlaces)}
    </div>
    <span className={classes.spokenValue}>
      {formatBreakdownValueName(rowName, cat, decimalPlaces)}
    </span>
  </div>
);

export function ScoredPossibleKeepDiscardExpandedRow({
  cribUncertainty = null,
  playUncertainty = null,
  scoredKeepDiscard,
  sortOrder,
  cribRole,
}: ScoredPossibleKeepDiscardExpandedRowProps) {
  const {
    avgCutAdded15s,
    avgCutAddedPairs,
    avgCutAddedRuns,
    avgCutAddedFlushes,
    avgCutAddedNobs,
    fifteensContributions,
    pairsContributions,
    runsContributions,
    flushesContributions,
    nobsContributions,
    keep,
    discard,
    cribStarterPoints,
    expectedCribPointBreakdown,
    expectedCribPoints,
    expectedPlayPoints,
    handPointsBreakdown,
  } = scoredKeepDiscard;
  const [areCutDetailsExpanded, setAreCutDetailsExpanded] = useState(false);
  const [areCribDetailsExpanded, setAreCribDetailsExpanded] = useState(false);
  const [arePlayDetailsExpanded, setArePlayDetailsExpanded] = useState(false);
  const cutResults = groupCutsByResults({
    discard,
    fifteens: fifteensContributions,
    flushes: flushesContributions,
    keep,
    nobs: nobsContributions,
    pairs: pairsContributions,
    runs: runsContributions,
  });
  const starterCategories: readonly Category[] = [
    { label: "15s", value: avgCutAdded15s },
    { label: "Pairs", value: avgCutAddedPairs },
    {
      isMutedHeader: avgCutAddedRuns === 0,
      label: "Runs",
      value: avgCutAddedRuns,
    },
    {
      isMutedHeader: avgCutAddedFlushes === 0,
      label: "Flushes",
      value: avgCutAddedFlushes,
    },
    {
      isMutedHeader: avgCutAddedNobs === 0,
      label: "Nobs",
      value: avgCutAddedNobs,
    },
    {
      label: "Total",
      value:
        avgCutAdded15s +
        avgCutAddedPairs +
        avgCutAddedRuns +
        avgCutAddedFlushes +
        avgCutAddedNobs,
    },
  ];
  const handCategories: readonly Category[] = [
    { label: "15s", value: handPointsBreakdown.fifteens },
    { label: "Pairs", value: handPointsBreakdown.pairs },
    { label: "Runs", value: handPointsBreakdown.runs },
    { label: "Flushes", value: handPointsBreakdown.flushes },
    { label: "Nobs", notApplicable: true, value: handPointsBreakdown.nobs },
    { label: "Total", value: handPointsBreakdown.total },
  ];
  const handleExpandedRowClick = useCallback(() => {
    setAreCutDetailsExpanded((expanded) => !expanded);
  }, []);
  const handleCribExpandedRowClick = useCallback(() => {
    setAreCribDetailsExpanded((expanded) => !expanded);
  }, []);
  const handlePlayExpandedRowClick = useCallback(() => {
    setArePlayDetailsExpanded((expanded) => !expanded);
  }, []);
  const renderCutResult = (result: CutResult) => (
    <CutResultRow
      cuts={result.cuts}
      fifteensPoints={result.fifteensPoints}
      flushesPoints={result.flushesPoints}
      key={getCutResultKey(result)}
      nobsPoints={result.nobsPoints}
      pairsPoints={result.pairsPoints}
      runsPoints={result.runsPoints}
      sortOrder={sortOrder}
      totalPoints={result.totalPoints}
    />
  );
  const renderLabel = (label: ReactNode) => {
    if (label === "+Cut avg") {
      return renderSummaryLabel({
        content: "+Cut avg",
        isExpanded: areCutDetailsExpanded,
      });
    }
    if (label === "Crib avg") {
      return renderSummaryLabel({
        content: "Crib avg",
        isExpanded: areCribDetailsExpanded,
      });
    }
    if (label === "You - Opp") {
      return renderSummaryLabel({
        content: "You - Opp",
        isExpanded: arePlayDetailsExpanded,
      });
    }
    return <div className={classes.summaryLabel}>{label}</div>;
  };
  const renderBreakdownRowContent = ({
    decimalPlaces,
    label,
    rowCategories,
    rowName,
  }: RenderBreakdownRowOptions) => (
    <>
      {renderLabel(label ?? rowName)}
      {rowCategories.map((cat) =>
        renderBreakdownValue(cat, decimalPlaces, rowName),
      )}
    </>
  );
  const renderBreakdownRow = (options: RenderBreakdownRowOptions) => {
    const { ariaExpanded, className = "", key, onClick } = options;
    const classNames = [
      classes.breakdownSummary,
      onClick && classes.breakdownSummaryButton,
      className,
    ]
      .filter(Boolean)
      .join(" ");
    if (onClick) {
      return (
        <button
          aria-expanded={ariaExpanded}
          className={classNames}
          key={key}
          onClick={onClick}
          type="button"
        >
          {renderBreakdownRowContent(options)}
        </button>
      );
    }

    return (
      <div
        className={classNames}
        key={key}
      >
        {renderBreakdownRowContent(options)}
      </div>
    );
  };
  const renderCribStarterRow = ({
    expectedCribPoints: starterCribPoints,
    pointBreakdown,
    starterRank,
  }: SignedExpectedCribStarterPoints) =>
    renderBreakdownRow({
      className: classes.starterDetailRow,
      decimalPlaces: DECIMAL_PLACES,
      key: starterRank,
      label: <CardLabel rank={starterRankToRank(starterRank)} />,
      rowCategories: createCribCategories({
        cribRole,
        expectedCribPoints: starterCribPoints,
        pointBreakdown,
        uncertainty: null,
      }),
      rowName: cribStarterName(starterRank),
    });
  const renderCribStarterRelationRow = ({
    expectedCribPoints: relationCribPoints,
    pointBreakdown,
    relation,
    starterRank,
    suits,
  }: ExpectedCribStarterSuitRelationPoints) =>
    renderBreakdownRow({
      className: classes.starterDetailRow,
      decimalPlaces: DECIMAL_PLACES,
      key: `${starterRank}:${relation}`,
      label: (
        <CardLabel
          rank={starterRankToRank(starterRank)}
          suits={suits}
        />
      ),
      rowCategories: createCribCategories({
        cribRole,
        expectedCribPoints: relationCribPoints,
        pointBreakdown,
        uncertainty: null,
      }),
      rowName: cribStarterName(starterRank, suits),
    });
  const renderCribStarterRows = (
    starterPoints: SignedExpectedCribStarterPoints,
  ) =>
    starterPoints.starterSuitRelationPoints.length > 0
      ? starterPoints.starterSuitRelationPoints.map(
          renderCribStarterRelationRow,
        )
      : renderCribStarterRow(starterPoints);

  const renderHeader = () => (
    <div className={classes.breakdownHeader}>
      <div className={classes.cutsHeader}>Points</div>
      {starterCategories.map((cat) => (
        <div
          className={[
            classes.categoryHeader,
            cat.isMutedHeader && classes.muted,
          ]
            .filter(Boolean)
            .join(" ")}
          key={cat.label}
        >
          {cat.label}
        </div>
      ))}
    </div>
  );
  const renderPlayBreakdown = () => {
    const [ponePlayRow, dealerPlayRow, youOppPlayRow] =
      getExpectedPlayBreakdownRows(
        expectedPlayPoints,
        cribRole,
        playUncertainty,
      );
    const perSeatPlayRows = [ponePlayRow, dealerPlayRow];
    return (
      <div className={classes.playBreakdown}>
        <div className={classes.playBreakdownHeader}>
          <div className={`${classes.cutsHeader} ${classes.noWrap}`}>
            Peg avg
          </div>
          {EXPECTED_PLAY_CATEGORY_LABELS.map((label) => (
            <div
              className={classes.categoryHeader}
              key={label}
            >
              {label}
            </div>
          ))}
        </div>
        {renderBreakdownRow({
          ariaExpanded: arePlayDetailsExpanded,
          className: classes.playBreakdownRow,
          decimalPlaces: DECIMAL_PLACES,
          key: youOppPlayRow.label,
          label: youOppPlayRow.label,
          onClick: handlePlayExpandedRowClick,
          rowCategories: youOppPlayRow.categories,
          rowName: `Peg avg, ${youOppPlayRow.label}`,
        })}
        {arePlayDetailsExpanded ? (
          <>
            {perSeatPlayRows.map(({ categories, label }) =>
              renderBreakdownRow({
                className: classes.playBreakdownRow,
                decimalPlaces: DECIMAL_PLACES,
                key: label,
                label,
                rowCategories: categories,
                rowName: `Peg avg, ${label}`,
              }),
            )}
            <div className={classes.playAssumption}>{PLAY_ASSUMPTION}</div>
          </>
        ) : null}
      </div>
    );
  };

  return (
    <tr
      className={classes.expandedRow}
      role="presentation"
    >
      <td colSpan={6}>
        <div className={classes.breakdownContainer}>
          {renderHeader()}
          {renderBreakdownRow({
            decimalPlaces: 0,
            rowCategories: handCategories,
            rowName: "Hand",
          })}
          {renderBreakdownRow({
            ariaExpanded: areCutDetailsExpanded,
            decimalPlaces: DECIMAL_PLACES,
            onClick: handleExpandedRowClick,
            rowCategories: starterCategories,
            rowName: "+Cut avg",
          })}
          {areCutDetailsExpanded ? (
            <div className={classes.cutResultsList}>
              {cutResults.map(renderCutResult)}
            </div>
          ) : null}
          {renderBreakdownRow({
            ariaExpanded: areCribDetailsExpanded,
            decimalPlaces: DECIMAL_PLACES,
            onClick: handleCribExpandedRowClick,
            rowCategories: createCribCategories({
              cribRole,
              expectedCribPoints,
              pointBreakdown: expectedCribPointBreakdown,
              uncertainty: cribUncertainty,
            }),
            rowName: "Crib avg",
          })}
          {areCribDetailsExpanded ? (
            <div className={classes.cribStarterList}>
              {cribStarterPoints
                .filter(hasRemainingStarters)
                .map(renderCribStarterRows)}
            </div>
          ) : null}
          {renderPlayBreakdown()}
          <OpeningPlays
            cribRole={cribRole}
            keep={keep}
          />
        </div>
      </td>
    </tr>
  );
}

ScoredPossibleKeepDiscardExpandedRow.defaultProps = {
  cribUncertainty: null,
  playUncertainty: null,
};
