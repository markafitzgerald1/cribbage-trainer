import {
  type ComponentType,
  Suspense,
  createElement,
  lazy,
  useCallback,
  useRef,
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
import { parseUrlAnalysisState } from "../ui/urlAnalysisState";
import { useDiscardOrPlayTrainerScreen } from "./useDiscardOrPlayTrainerScreen";

const PlayBotHand = lazy<
  ComponentType<{
    readonly headingRef: ((heading: HTMLHeadingElement | null) => void) | null;
    readonly initialSortOrder: SortOrder | null;
    readonly isHidden: boolean;
    readonly onOpenTrainer: OpenTrainer;
    readonly onReturn: () => void;
    readonly opening: number;
    readonly onSortOrderChange: (sortOrder: SortOrder) => void;
    readonly reportEvent: (...event: PlayEvent) => void;
  }>
>(() =>
  import("./PlayBotHand").then(
    (module) => ({ default: module.PlayBotHand }),
    () => ({ default: PlayUnavailable }),
  ),
);

type ShownView = ReturnType<typeof useDiscardOrPlayTrainerScreen>["view"];

const focusTrainerHeading = (heading: HTMLHeadingElement | null) => {
  heading?.focus();
};

export function TrainerEntry(props: Omit<TrainerProps, "headingRef">) {
  const {
    handleOpenTrainer,
    handlePlay,
    handleReturn,
    hasOpenedReview,
    trainerKey,
    view,
  } = useDiscardOrPlayTrainerScreen();
  const { initialSortOrder } = props;
  // The address is left alone in play, so a choice made there is handed back here.
  const [playSortOrder, setPlaySortOrder] = useState<SortOrder | null>(null);
  const sortOrder = playSortOrder ?? initialSortOrder ?? null;
  const { loadGoogleAnalytics, trackEvent } = props;
  const [opening, setOpening] = useState(0);
  // A deal asked for before the grant must not report its failure after it.
  const handsDealtBeforeGrant = useRef(new Set<string>());
  const reportPlayEvent = useCallback(
    (...event: PlayEvent) => {
      const isConsented = readPlayEventsConsent();
      if (event[0] === "play_hand_started" && !isConsented) {
        handsDealtBeforeGrant.current.add(event[1].tryId);
      }
      if (
        isConsented &&
        !(
          event[0] === "play_error" &&
          event[1].stage === "deal" &&
          handsDealtBeforeGrant.current.has(event[1].tryId)
        )
      ) {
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

  const handlePlayHand = useCallback(() => {
    // The trainer writes its order to the address.
    setPlaySortOrder(parseUrlAnalysisState(window.location.search).sortOrder);
    setOpening((count) => count + 1);
    handlePlay();
  }, [handlePlay]);

  const isPlayShown = view.mode === "play";
  // The trainer keeps the props it started with, and stays mounted behind play so that nothing on its board is lost.
  const [kept, setKept] = useState<{ key: number; view: ShownView } | null>(
    null,
  );
  if (!isPlayShown && kept?.key !== trainerKey) {
    setKept({ key: trainerKey, view });
  }
  // Such a board is read from the address again on each return.
  if (isPlayShown && hasOpenedReview && kept !== null) {
    setKept(null);
  }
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
            headingRef={
              view.mode === "play" && view.isFromButton
                ? focusTrainerHeading
                : null
            }
            initialSortOrder={sortOrder}
            isHidden={!isPlayShown}
            onOpenTrainer={handleOpenTrainer}
            onReturn={handleReturn}
            onSortOrderChange={setPlaySortOrder}
            opening={opening}
            reportEvent={reportPlayEvent}
          />
        </Suspense>
      )}
      {kept === null
        ? null
        : createElement(Trainer, {
            ...props,
            ...("hand" in kept.view ? kept.view.hand : null),
            headingRef:
              isPlayShown || view.mode === "trainer"
                ? null
                : focusTrainerHeading,
            key: kept.key,
            onPlayHand: handlePlayHand,
            playVisit: {
              isAway: isPlayShown,
              // A linked hand carries its own order in its address.
              sortOrder: view.mode === "returned" ? playSortOrder : null,
            },
            // A linked hand carries its own order in its address.
            ...(kept.view.mode === "returned" && playSortOrder !== null
              ? { initialSortOrder: playSortOrder }
              : null),
          })}
    </>
  );
}
