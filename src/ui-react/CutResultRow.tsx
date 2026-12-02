import * as classes from "./CutResultRow.module.css";
import { type Rank, type Suit } from "../game/Card";
import { formatBreakdownValueName, formatSpokenRanks } from "./analysisSpeech";
import { CardLabel } from "./CardLabel";
import { type GroupedCut } from "./groupCutsByResults";
import { SortOrder } from "../ui/SortOrder";
import { spokenValue } from "./ScoredPossibleKeepDiscardExpandedRow.module.css";

interface CutResultRowProps {
  readonly cuts: readonly GroupedCut[];
  readonly sortOrder: SortOrder;
  readonly fifteensPoints: number;
  readonly pairsPoints: number;
  readonly runsPoints: number;
  readonly flushesPoints: number;
  readonly nobsPoints: number;
  readonly totalPoints: number;
}

interface VisualGroup {
  readonly ranks: Rank[];
  readonly suits: readonly Suit[];
  readonly isAllRemaining: boolean;
  readonly key: string;
}

const LAST_ARRAY_ITEM_OFFSET = 1;

function mergeCutsByRank(cuts: readonly GroupedCut[]): GroupedCut[] {
  const mergedCutsByRank = new Map<
    Rank,
    { suits: Set<Suit>; isAllRemaining: boolean }
  >();
  for (const cut of cuts) {
    const existing = mergedCutsByRank.get(cut.rank);
    if (existing) {
      for (const suit of cut.suits) {
        existing.suits.add(suit);
      }
      existing.isAllRemaining ||= cut.isAllRemaining;
    } else {
      mergedCutsByRank.set(cut.rank, {
        isAllRemaining: cut.isAllRemaining,
        suits: new Set(cut.suits),
      });
    }
  }

  return Array.from(mergedCutsByRank.entries()).map(([rank, data]) => ({
    isAllRemaining: data.isAllRemaining,
    rank,
    suits: Array.from(data.suits),
  }));
}

export function CutResultRow({
  cuts,
  sortOrder,
  fifteensPoints,
  pairsPoints,
  runsPoints,
  flushesPoints,
  nobsPoints,
  totalPoints,
}: CutResultRowProps) {
  const mergedCuts = mergeCutsByRank(cuts);

  const sortedCuts = mergedCuts.sort((first, second) =>
    sortOrder === SortOrder.Ascending
      ? first.rank - second.rank
      : second.rank - first.rank,
  );

  const visualGroups: VisualGroup[] = [];
  for (const cut of sortedCuts) {
    const suitKey = cut.isAllRemaining
      ? "all"
      : [...cut.suits].sort().join(",");
    const existing = visualGroups[visualGroups.length - LAST_ARRAY_ITEM_OFFSET];

    if (existing?.key === suitKey) {
      existing.ranks.push(cut.rank);
    } else {
      visualGroups.push({
        isAllRemaining: cut.isAllRemaining,
        key: suitKey,
        ranks: [cut.rank],
        suits: cut.isAllRemaining ? [] : cut.suits,
      });
    }
  }

  const renderGroup = (group: VisualGroup) => (
    <span
      className={`${classes.genericCut} generic-cut`}
      key={group.key + group.ranks.join("-")}
    >
      <CardLabel
        ranks={group.ranks}
        suits={group.suits}
      />
    </span>
  );

  const cutNames = visualGroups
    .map(({ ranks, suits }) => formatSpokenRanks(ranks, suits))
    .join("; ");
  const rowName = `Cut ${cutNames}`;

  return (
    <div className={classes.cutResultRow}>
      <div className={`${classes.cutsColumn} cut-cards-column`}>
        {visualGroups.map((group) => renderGroup(group))}
      </div>
      {[
        { label: "fifteens", value: fifteensPoints },
        { label: "pairs", value: pairsPoints },
        { label: "runs", value: runsPoints },
        { label: "flushes", value: flushesPoints },
        { label: "nobs", value: nobsPoints },
        { label: "total", value: totalPoints },
      ].map((cat) => (
        <div
          className={
            cat.label === "total"
              ? `${classes.totalColumn} total-column`
              : `${classes.pointsColumn} points-column`
          }
          key={cat.label}
        >
          <span
            aria-hidden="true"
            className={cat.value === 0 ? classes.muted : ""}
          >
            {cat.value === 0 ? "—" : cat.value}
          </span>
          <span className={spokenValue}>
            {formatBreakdownValueName(rowName, cat, 0)}
          </span>
        </div>
      ))}
    </div>
  );
}
