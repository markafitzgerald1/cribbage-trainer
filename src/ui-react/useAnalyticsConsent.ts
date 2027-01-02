import {
  type AnalyticsChoice,
  DECISION_QUALITY_MEASUREMENT,
  hasPersistedAnalyticsConsent,
  readAnalyticsChoice,
  storeAdditionsAccepted,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
  withdrawAnalyticsConsent,
} from "../ui/analyticsConsent";
import {
  getHistoryEntryState,
  saveWithdrawalNoticeForReload,
} from "./trainerHistoryEntry";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { clearGoogleAnalyticsCookies } from "../ui/clearGoogleAnalyticsCookies";
import { dropPracticeTiming } from "../ui/discardTally";
import { updateLoadedAnalyticsConsent } from "../ui/loadGoogleAnalytics";

export const useAnalyticsConsent = (
  loadGoogleAnalytics: (consented: boolean | null) => void,
) => {
  const choiceOnFirstRender = useMemo(() => readAnalyticsChoice(), []);
  const [choice, setChoice] = useState<AnalyticsChoice>(choiceOnFirstRender);
  const analyticsConsented = choice.consented;
  const [withdrawalUnsaved, setWithdrawalUnsaved] = useState(
    () =>
      choiceOnFirstRender.consented === null &&
      getHistoryEntryState()?.analyticsWithdrawalUnsaved === true,
  );
  useEffect(() => {
    if (
      choiceOnFirstRender.consented !== null &&
      getHistoryEntryState()?.analyticsWithdrawalUnsaved === true &&
      hasPersistedAnalyticsConsent(choiceOnFirstRender.consented)
    ) {
      saveWithdrawalNoticeForReload(false);
    }
  }, [choiceOnFirstRender]);
  const setConsented = useCallback(
    (value: boolean) => {
      if (value) {
        const granted = storeAnalyticsChoice(true);
        setChoice(granted);
        if (granted.consented === true) {
          updateLoadedAnalyticsConsent(true);
          setWithdrawalUnsaved(false);
          saveWithdrawalNoticeForReload(false);
        }
        return;
      }
      const withdrawal = withdrawAnalyticsConsent();
      setChoice(withdrawal.choice);
      updateLoadedAnalyticsConsent(false);
      clearGoogleAnalyticsCookies();
      const unsaved = withdrawal.result !== "saved";
      setWithdrawalUnsaved(unsaved);
      const reload = analyticsConsented && withdrawal.result !== "in-memory";
      if (!unsaved || reload) {
        saveWithdrawalNoticeForReload(unsaved);
      }
      if (reload) {
        window.location.reload();
      }
    },
    [analyticsConsented],
  );
  const [policyUpdateUnsaved, setPolicyUpdateUnsaved] = useState(false);
  const choosePolicyUpdate = (accepted: boolean) => {
    try {
      setChoice(storePolicyUpdateChoice(accepted, choice));
    } catch {
      // The question stays owed, and the prompt offers withdrawal instead.
      setPolicyUpdateUnsaved(true);
    }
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
      choice.discardSortOrderConsented,
      choice.playEventsConsented,
      choice.trainingConsented,
    ].every(Boolean)
      ? null
      : allowAdditions,
    allowDecisionQuality,
    choice,
    choosePolicyUpdate,
    policyUpdateUnsaved,
    setConsented,
    wasAnsweredOnFirstRender: choiceOnFirstRender.consented !== null,
    withdrawalUnsaved,
  };
};
