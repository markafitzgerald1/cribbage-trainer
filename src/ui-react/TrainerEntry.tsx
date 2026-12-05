import * as classes from "./PlayBotHand.module.css";
import {
  type ComponentType,
  Suspense,
  createElement,
  lazy,
  useCallback,
  useState,
} from "react";
import { Trainer, type TrainerProps } from "./Trainer";
import { hasPlayFlag, removePlayFlag } from "../ui/urlAnalysisState";
import {
  readAnalyticsChoice,
  readPlayEventsConsent,
} from "../ui/analyticsConsent";
import type { PlayEvent } from "../ui/trackEvent";
import { PlayUnavailable } from "./PlayUnavailable";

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
        // Play can open directly before Trainer has mounted and loaded the tag.
        loadGoogleAnalytics(true);
        trackEvent(readAnalyticsChoice(), ...event);
      }
    },
    [loadGoogleAnalytics, trackEvent],
  );

  if (mode === "play") {
    return (
      <Suspense
        fallback={
          <p
            className={classes.screen}
            role="status"
          >
            Loading hand…
          </p>
        }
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
