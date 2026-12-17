import {
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storePolicyUpdateChoice,
} from "../ui/analyticsConsent";
import { type RenderResult, fireEvent } from "@testing-library/react";
import {
  lastDiscardScorePayload,
  setAnalysisTables,
} from "./Trainer.test.common";

export const startWithDecisionQuality = () => {
  localStorage.setItem(analyticsConsentKey, "true");
  localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");
  localStorage.setItem(acceptedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
};

export const answerUpdate = (accepted: boolean) => () => {
  startWithDecisionQuality();
  storePolicyUpdateChoice(accepted);
};

export const acceptFullPolicy = () => storeAnalyticsChoice(true);

export const prepareTelemetry = (answer: () => unknown) => {
  clearAnalyticsChoice();
  answer();
  setAnalysisTables();
  window.dataLayer = [];
};

export const lastScore = () =>
  lastDiscardScorePayload() as { readonly sort_order?: string } | undefined;

export const completeDiscard = (view: RenderResult) => {
  view
    .getAllByRole("checkbox")
    .slice(0, 2)
    .forEach((checkbox) => {
      fireEvent.click(checkbox);
    });
};
