import type { BotHandResult, BotShardLookup } from "../game/botHand";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { loadTable as loadCribTable } from "../game/expectedCribPointsTableLoader";
import { loadTable as loadPlayTable } from "../game/expectedPlayPointsTableLoader";
import { render } from "@testing-library/react";

export const mountLatestReview = async (
  lookup: BotShardLookup,
  hand: BotHandResult,
) => {
  await Promise.all([loadCribTable(), loadPlayTable()]);
  render(
    <HandReview
      hand={hand}
      lookup={lookup}
      sortOrder={SortOrder.Descending}
      tryId="latest"
    />,
  );
};
