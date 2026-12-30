import * as classes from "./PlayBotHand.module.css";
import * as practiceClasses from "./PracticeDrillPanel.module.css";
import { focusButton, handleKeyDown } from "./PlayUnavailable";
import { renderRecentLosses, storedLosses } from "./recentLosses";
import { CostliestPlays } from "./CostliestPlays";
import type { Screen } from "./playBotHandScreen";
import type { SortOrder } from "../ui/SortOrder";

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
        onKeyDown={handleKeyDown}
        ref={focusButton}
        type="button"
      >
        Deal
      </button>
    )}
    {["ready", "discard", "pegging", "complete"].includes(kind) &&
      renderRecentLosses(averages)}
    {(kind === "ready" || kind === "discard") && (
      <CostliestPlays sortOrder={sortOrder} />
    )}
  </>
);
