import {
  type ComponentType,
  Suspense,
  createElement,
  lazy,
  useCallback,
  useState,
} from "react";
import { PlayUnavailable, renderPlayNotice } from "./PlayUnavailable";
import { Trainer, type TrainerProps } from "./Trainer";
import {
  readAnalyticsChoice,
  readPlayEventsConsent,
} from "../ui/analyticsConsent";
import type { OpenTrainer } from "./HandReview";
import type { PlayEvent } from "../ui/trackEvent";
import type { SortOrder } from "../ui/SortOrder";
import { useDiscardOrPlayTrainerScreen } from "./useDiscardOrPlayTrainerScreen";

const PlayBotHand = lazy<
  ComponentType<{
    readonly initialSortOrder: SortOrder | null;
    readonly isHidden: boolean;
    readonly onOpenTrainer: OpenTrainer;
    readonly onReturn: () => void;
    readonly onSortOrderChange: (sortOrder: SortOrder) => void;
    readonly reportEvent: (...event: PlayEvent) => void;
  }>
>(() =>
  import("./PlayBotHand").then(
    (module) => ({ default: module.PlayBotHand }),
    () => ({ default: PlayUnavailable }),
  ),
);

const focusTrainerHeading = (heading: HTMLHeadingElement | null) => {
  heading?.focus();
};

export function TrainerEntry(props: Omit<TrainerProps, "headingRef">) {
  const { handleOpenTrainer, handlePlay, handleReturn, view } =
    useDiscardOrPlayTrainerScreen();
  const { initialSortOrder } = props;
  // The address is left alone in play, so a choice made there is handed back here.
  const [playSortOrder, setPlaySortOrder] = useState<SortOrder | null>(null);
  const sortOrder = playSortOrder ?? initialSortOrder ?? null;
  const { loadGoogleAnalytics, trackEvent } = props;
  const reportPlayEvent = useCallback(
    (...event: PlayEvent) => {
      if (readPlayEventsConsent()) {
        try {
          // Play can open directly before Trainer has mounted and loaded the tag.
          const choice = readAnalyticsChoice();
          loadGoogleAnalytics(choice.consented);
          trackEvent(choice, ...event);
        } catch {
          // Storage that fails part way costs the event, never the hand.
        }
      }
    },
    [loadGoogleAnalytics, trackEvent],
  );

  const isPlayShown = view.mode === "play";
  return (
    <>
      {/* Kept once opened, so a hand in play is still there on the way back. */}
      {view.mode === "trainer" ? null : (
        <Suspense
          fallback={
            isPlayShown
              ? renderPlayNotice({
                  message: "Loading hand…",
                  onReturn: handleReturn,
                  role: "status",
                })
              : null
          }
        >
          <PlayBotHand
            initialSortOrder={sortOrder}
            isHidden={!isPlayShown}
            onOpenTrainer={handleOpenTrainer}
            onReturn={handleReturn}
            onSortOrderChange={setPlaySortOrder}
            reportEvent={reportPlayEvent}
          />
        </Suspense>
      )}
      {isPlayShown
        ? null
        : createElement(Trainer, {
            ...props,
            ...("hand" in view ? view.hand : null),
            headingRef: view.mode === "trainer" ? null : focusTrainerHeading,
            onPlayHand: handlePlay,
            // A linked hand carries its own order in its address.
            ...(view.mode === "returned" && playSortOrder !== null
              ? { initialSortOrder: playSortOrder }
              : null),
          })}
    </>
  );
}
