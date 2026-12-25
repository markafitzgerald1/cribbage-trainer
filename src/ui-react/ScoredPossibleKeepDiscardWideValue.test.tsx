/* jscpd:ignore-start */
import { describe, expect, it } from "@jest/globals";
import {
  expectedCribPointsTable,
  expectedPlayPointsTable,
} from "../analysis/analysis.test.common";
import { CribRole } from "../game/expectedCribPoints";
import { ScoredPossibleKeepDiscard } from "./ScoredPossibleKeepDiscard";
import { SortOrder } from "../ui/SortOrder";
import { allScoredKeepDiscardsByExpectedNetScoreDescending } from "../analysis/analysis";
import { parseHand } from "../game/Card";
import { render } from "@testing-library/react";
/* jscpd:ignore-end */

// Throwing two fives to the opponent is the last-ranked option, at a two-digit loss.
const renderWorstDiscard = () => {
  const cards = parseHand("5C,5D,7H,10S,QC,KD").map((card, dealOrder) => ({
    ...card,
    dealOrder,
  }));
  const options = allScoredKeepDiscardsByExpectedNetScoreDescending(
    cards,
    CribRole.Pone,
    { crib: expectedCribPointsTable, play: expectedPlayPointsTable },
  );

  return render(
    <table>
      <tbody>
        <ScoredPossibleKeepDiscard
          cribRole={CribRole.Pone}
          highlightTier="none"
          optionCount={options.length}
          rowIndex={0}
          scoredKeepDiscard={options.at(-1) as (typeof options)[number]}
          sortOrder={SortOrder.Descending}
        />
      </tbody>
    </table>,
  );
};

describe("a two-digit loss", () => {
  it("marks only what precedes its point to be condensed", () => {
    const { container } = renderWorstDiscard();

    expect(
      [...container.querySelectorAll('[class*="wideInteger"]')].map(
        (element) => element.textContent,
      ),
    ).toStrictEqual(["−10"]);
  });
});
