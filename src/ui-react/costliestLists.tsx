import * as classes from "./PlayBotHand.module.css";
import { CostliestDiscards } from "./CostliestDiscards";
import { CostliestPlays } from "./CostliestPlays";
import type { SortOrder } from "../ui/SortOrder";

// Side by side, as a second line does not fit a phone in landscape.
export const renderCostliestLists = (sortOrder: SortOrder) => (
  <div className={classes.costliest}>
    <CostliestDiscards sortOrder={sortOrder} />
    <CostliestPlays sortOrder={sortOrder} />
  </div>
);
