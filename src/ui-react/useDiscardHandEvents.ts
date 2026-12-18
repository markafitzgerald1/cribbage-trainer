import {
  type AnalyticsChoice,
  hasCurrentTrainingConsent,
} from "../ui/analyticsConsent";
import type {
  HandStartSource,
  TrackEvent,
  TrainerEvent,
} from "../ui/trackEvent";
import { type RefObject, useCallback, useEffect } from "react";
import { useEventEmitter } from "./useEventEmitter";

export interface HandEventScope {
  readonly dealNonce: string;
  readonly generatedFromSeed: boolean;
  readonly handStartSource: HandStartSource;
  handStarted: boolean;
}

export const useDiscardHandEvents = (
  choice: AnalyticsChoice,
  trackEvent: TrackEvent,
  stateRef: RefObject<HandEventScope>,
) => {
  const {
    currentChoice,
    emit: send,
    emitAs: sendAs,
  } = useEventEmitter(choice, trackEvent);
  const reportHandStarted = useCallback(() => {
    const state = stateRef.current;
    const liveChoice = currentChoice();
    const trainingConsented = hasCurrentTrainingConsent(liveChoice);
    if (
      liveChoice.consented !== true ||
      (state.handStartSource === "drill" && !trainingConsented)
    ) {
      return false;
    }
    if (!state.handStarted) {
      state.handStarted = true;
      send("hand_started", {
        dealNonce: state.dealNonce,
        generatedFromSeed: state.generatedFromSeed,
        ...(trainingConsented && {
          isInstalled:
            window.matchMedia?.("(display-mode: standalone)").matches ||
            Reflect.get(navigator, "standalone") === true,
        }),
        source: state.handStartSource,
      });
    }
    return true;
  }, [currentChoice, send, stateRef]);
  useEffect(() => {
    reportHandStarted();
  }, [
    choice.consented,
    choice.trainingConsented,
    reportHandStarted,
    trackEvent,
  ]);

  const emitAs = useCallback(
    (eligible: boolean, ...event: TrainerEvent) => {
      // A later grant can open the scope. Every drill send also checks shared storage.
      if (
        stateRef.current.handStartSource === "drill" &&
        (!eligible || !reportHandStarted())
      ) {
        return false;
      }
      return sendAs(eligible, ...event);
    },
    [reportHandStarted, sendAs, stateRef],
  );
  const emit = useCallback(
    (...event: TrainerEvent) => emitAs(true, ...event),
    [emitAs],
  );
  return { currentChoice, emit, emitAs, reportHandStarted };
};
