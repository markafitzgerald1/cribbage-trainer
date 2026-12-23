import { type DiscardTallySummary, hasTallyToShow } from "../ui/discardTally";
import type {
  StartAutoDrillHandler,
  StartDrillHandler,
} from "./usePracticeDrill";
import { DiscardTallyView } from "./DiscardTallyView";
import { InstallBannerView } from "./InstallBannerView";
import type { SortOrder } from "../ui/SortOrder";
import { useInstallPrompt } from "./useInstallPrompt";

interface TallyWithInstallOfferProps {
  // One request at a time: the install offer waits for the analytics answer.
  readonly analyticsChoice: {
    readonly consented: boolean | null;
    readonly needsPolicyUpdateChoice: boolean;
  };
  // The drill's analysis needs the height the offer would take.
  readonly isPracticeDrill: boolean;
  readonly onStartAutoDrill: StartAutoDrillHandler | null;
  readonly onStartDrill: StartDrillHandler | null;
  readonly sortOrder: SortOrder;
  readonly summary: DiscardTallySummary;
}

export function TallyWithInstallOffer({
  analyticsChoice,
  isPracticeDrill,
  onStartAutoDrill,
  onStartDrill,
  sortOrder,
  summary,
}: TallyWithInstallOfferProps) {
  // Called before the early return: the browser fires its install event once, usually before any discard.
  const { onDismiss, onInstall, showsIosSteps, showsMenuSteps } =
    useInstallPrompt();
  if (!hasTallyToShow(summary)) {
    return null;
  }
  const isAwaitingConsent =
    analyticsChoice.consented === null ||
    analyticsChoice.needsPolicyUpdateChoice;
  return (
    <DiscardTallyView
      footer={
        summary.decisions > 0 && !isAwaitingConsent && !isPracticeDrill ? (
          <InstallBannerView
            onDismiss={onDismiss}
            onInstall={onInstall}
            showsIosSteps={showsIosSteps}
            showsMenuSteps={showsMenuSteps}
          />
        ) : null
      }
      onStartAutoDrill={onStartAutoDrill}
      onStartDrill={onStartDrill}
      sortOrder={sortOrder}
      summary={summary}
    />
  );
}
