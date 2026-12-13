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
import { hasPlayFlag, removePlayFlag } from "../ui/urlAnalysisState";
import {
  readAnalyticsChoice,
  readPlayEventsConsent,
} from "../ui/analyticsConsent";
import type { PlayEvent } from "../ui/trackEvent";

const PlayBotHand = lazy<
  ComponentType<{
    readonly onReturn: () => void;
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
  const [mode, setMode] = useState(() =>
    hasPlayFlag(window.location.search) ? "play" : "trainer",
  );
  const handleReturn = useCallback(() => {
    const { hash, pathname, search } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${removePlayFlag(search)}${hash}`,
    );
    setMode("returned");
  }, []);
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

  if (mode === "play") {
    return (
      <Suspense
        fallback={renderPlayNotice({
          message: "Loading hand…",
          onReturn: handleReturn,
          role: "status",
        })}
      >
        <PlayBotHand
          onReturn={handleReturn}
          reportEvent={reportPlayEvent}
        />
      </Suspense>
    );
  }

  return createElement(Trainer, {
    ...props,
    headingRef: mode === "returned" ? focusTrainerHeading : null,
  });
}
