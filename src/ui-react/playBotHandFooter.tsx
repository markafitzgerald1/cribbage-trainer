import * as classes from "./PlayBotHand.module.css";
import * as practiceClasses from "./PracticeDrillPanel.module.css";
import { renderRecentLosses, storedLosses } from "./recentLosses";
import { CostliestDiscards } from "./CostliestDiscards";
import { CostliestPlays } from "./CostliestPlays";
import type { Screen } from "./playBotHandScreen";
import type { SortOrder } from "../ui/SortOrder";
import { focusButton } from "./PlayUnavailable";

export const renderFooter = (
  kind: Screen["kind"],
  handleDeal: () => void,
  {
    averages,
    sortOrder,
  }: {
    readonly averages: ReturnType<typeof storedLosses>;
    readonly sortOrder: SortOrder;
  },
) => (
  <>
    {(kind === "ready" || kind === "complete") && (
      <button
        className={`${practiceClasses.primary} ${classes.action}`}
        onClick={handleDeal}
        ref={focusButton}
        type="button"
      >
        Deal
      </button>
    )}
    {["ready", "discard", "pegging", "complete"].includes(kind) &&
      renderRecentLosses(averages)}
    {(kind === "ready" || kind === "discard") && (
      <>
        <CostliestDiscards sortOrder={sortOrder} />
        <CostliestPlays sortOrder={sortOrder} />
      </>
    )}
  </>
);
