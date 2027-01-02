import * as classes from "./PlayBotHand.module.css";
import {
  type CostlyDiscard,
  areCostlyDiscardsUnsaved,
  costlyTablesId,
  readCostlyDiscards,
} from "../ui/costlyDiscards";
import { inOrder, renderMiniCards } from "./playBotHandCounting";
import { parseHand, serializeCard } from "../game/Card";
import {
  removePlayFlag,
  serializeUrlAnalysisState,
} from "../ui/urlAnalysisState";
import { CribRole } from "../game/expectedCribPoints";
import { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import type { SortOrder } from "../ui/SortOrder";
import { renderLoss } from "./recentLosses";
import { useCostliestList } from "./useCostliestList";

interface CostliestDiscardsProps {
  readonly sortOrder: SortOrder;
}

// It opens beside the game, so a hand in progress is not lost.
const trainerHref = (
  { dealt, seat, thrown }: CostlyDiscard,
  sortOrder: SortOrder,
) => {
  const discarded = thrown.split(",");
  return serializeUrlAnalysisState(removePlayFlag(window.location.search), {
    cribRole: seat === "dealer" ? CribRole.Dealer : CribRole.Pone,
    dealtCards: parseHand(dealt).map((card, dealOrder) => ({
      ...card,
      dealOrder,
      kept: !discarded.includes(serializeCard(card)),
    })),
    scoreSortKey: ScoredKeepDiscardSortKey.ExpectedNetPoints,
    sortOrder,
  });
};

const renderCostlyDiscard = (discard: CostlyDiscard, sortOrder: SortOrder) => {
  const cards = (serialized: string) =>
    renderMiniCards(inOrder(parseHand(serialized), sortOrder));
  const thrown = discard.thrown.split(",");
  const kept = inOrder(
    parseHand(discard.dealt).filter(
      (card) => !thrown.includes(serializeCard(card)),
    ),
    sortOrder,
  );
  return (
    <li
      className={classes.costly}
      key={discard.handId}
    >
      <details>
        <summary>
          <strong>
            {renderLoss(discard.cost)} lost <span aria-hidden="true">·</span>{" "}
            {discard.seat}
          </strong>
          <span className={classes.line}>
            <span className={classes.together}>
              You kept {renderMiniCards(kept)}
            </span>{" "}
            <span className={classes.together}>
              and threw {cards(discard.thrown)}
            </span>
          </span>
        </summary>
        <div className={classes.parts}>
          <div>Best throw: {cards(discard.best)}</div>
          {discard.tables === costlyTablesId ? null : (
            <p>Measured with other tables.</p>
          )}
          <a
            className={classes.trainerLink}
            href={trainerHref(discard, sortOrder)}
            rel="noreferrer noopener"
            target="_blank"
          >
            Open this hand in the discard trainer
          </a>
        </div>
      </details>
    </li>
  );
};

export function CostliestDiscards({ sortOrder }: CostliestDiscardsProps) {
  return useCostliestList<CostlyDiscard>({
    empty:
      "None yet. When you finish a hand, a throw that cost you points is added here.",
    isRefused: areCostlyDiscardsUnsaved,
    note: (shown) =>
      shown.some(({ tables }) => tables !== costlyTablesId)
        ? " Some were measured with other tables."
        : null,
    noun: "discards",
    read: readCostlyDiscards,
    renderItem: (discard) => renderCostlyDiscard(discard, sortOrder),
    scale: "Costs are expected points, against the best throw.",
    title: "Your costliest discards",
    unsaved: "Your latest discard loss could not be saved in this browser.",
  });
}
