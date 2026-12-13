import {
  type AnalyticsChoice,
  DECISION_QUALITY_MEASUREMENT,
  readAnalyticsChoice,
  storeAdditionsAccepted,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "../ui/analyticsConsent";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { clearGoogleAnalyticsCookies } from "../ui/clearGoogleAnalyticsCookies";
import { dropPracticeTiming } from "../ui/discardTally";

export const useAnalyticsConsent = (
  loadGoogleAnalytics: (consented: boolean | null) => void,
) => {
  const choiceOnFirstRender = useMemo(() => readAnalyticsChoice(), []);
  const [choice, setChoice] = useState<AnalyticsChoice>(choiceOnFirstRender);
  const analyticsConsented = choice.consented;
  const setConsented = useCallback(
    (value: boolean) => {
      setChoice(storeAnalyticsChoice(value));
      if (!value) {
        clearGoogleAnalyticsCookies();
        if (analyticsConsented) {
          window.location.reload();
        }
      }
    },
    [analyticsConsented],
  );
  const choosePolicyUpdate = (accepted: boolean) => {
    setChoice(storePolicyUpdateChoice(accepted, choice));
  };
  const allowAdditions = useCallback(() => {
    setChoice(storeAdditionsAccepted());
  }, []);
  const allowDecisionQuality = useCallback(() => {
    setChoice(storeMeasurementAccepted(DECISION_QUALITY_MEASUREMENT));
  }, []);
  useEffect(() => {
    if (analyticsConsented === false) {
      clearGoogleAnalyticsCookies();
    }
  }, [analyticsConsented]);
  useEffect(dropPracticeTiming, [choice]);
  // A returning player can have a visible tally whose child effect reports before parent passive effects.
  useLayoutEffect(() => {
    loadGoogleAnalytics(analyticsConsented);
  }, [analyticsConsented, loadGoogleAnalytics]);
  return {
    allowAdditions: [
      choice.analysisSortConsented,
      choice.decisionTimeConsented,
      choice.discardSortOrderConsented,
      choice.trainingConsented,
    ].every(Boolean)
      ? null
      : allowAdditions,
    allowDecisionQuality,
    choice,
    choosePolicyUpdate,
    setConsented,
    wasAnsweredOnFirstRender: choiceOnFirstRender.consented !== null,
  };
};
