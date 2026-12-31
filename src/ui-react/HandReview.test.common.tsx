import type { BotHandResult, BotShardLookup } from "../game/botHand";
import { act, render } from "@testing-library/react";
import { renderRecentLosses, storedLosses } from "./recentLosses";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { loadTable as loadCribTable } from "../game/expectedCribPointsTableLoader";
import { loadTable as loadPlayTable } from "../game/expectedPlayPointsTableLoader";
import { useState } from "react";

function ReviewWithAverages({
  hand,
  lookup,
}: {
  readonly hand: BotHandResult;
  readonly lookup: BotShardLookup;
}) {
  const [averages, setAverages] = useState(storedLosses);
  return (
    <>
      <HandReview
        hand={hand}
        lookup={lookup}
        onLosses={setAverages}
        sortOrder={SortOrder.Descending}
        tryId="latest"
      />
      {renderRecentLosses(averages)}
    </>
  );
}

export const mountLatestReview = async (
  lookup: BotShardLookup,
  hand: BotHandResult,
) => {
  await Promise.all([loadCribTable(), loadPlayTable()]);
  await act(() => {
    render(
      <ReviewWithAverages
        hand={hand}
        lookup={lookup}
      />,
    );
    return Promise.resolve();
  });
};
