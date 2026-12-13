import type { TrackEvent, TrainerEvent } from "../ui/trackEvent";
import { useCallback, useLayoutEffect, useRef } from "react";
import type { AnalyticsChoice } from "../ui/analyticsConsent";
import { bindTrainingChoice } from "../ui/trainingTelemetry";

// Timer and interaction callbacks read consent when they fire, not when they were created, so the latest values live in a ref rather than in each callback's closure.
export const useEventEmitter = (
  choice: AnalyticsChoice,
  trackEvent: TrackEvent,
) => {
  const latestRef = useRef({ choice, trackEvent });
  /*
   * A layout effect, because the reader that matters is a child's passive
   * effect: the analysis reports itself rendered from one, and those run
   * before the parent's passive effects. Syncing this ref passively would
   * hand that reader the previous render's consent, which is precisely the
   * withdrawal committed alongside the analysis it was still loading.
   */
  useLayoutEffect(() => {
    latestRef.current = { choice, trackEvent };
    return bindTrainingChoice(choice);
  }, [choice, trackEvent]);
  const send = useCallback((eligible: boolean, ...event: TrainerEvent) => {
    const { choice: liveChoice, trackEvent: sendEvent } = latestRef.current;
    const consented = eligible ? liveChoice.consented : false;
    sendEvent({ ...liveChoice, consented }, ...event);
    // Callers that pair a later event need to know whether this one was sent.
    return consented === true;
  }, []);
  const emit = useCallback(
    (...event: TrainerEvent) => send(true, ...event),
    [send],
  );
  const currentChoice = useCallback(() => latestRef.current.choice, []);
  return { currentChoice, emit, emitAs: send };
};
