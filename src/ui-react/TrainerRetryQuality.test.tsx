import {
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { describe, expect, it } from "@jest/globals";
import { bindTrainingChoice } from "../ui/trainingTelemetry";
import { eventPayloads } from "./Trainer.test.common";
import { gradeLosingRetryAfter } from "./usePracticeDrill.test.common";

describe("a retry chosen before discard quality was allowed", () => {
  it("sends no points lost when graded after the grant", () => {
    clearAnalyticsChoice();
    window.dataLayer = [];
    const choice = storeAnalyticsChoice(true);
    const everything = localStorage.getItem(acceptedMeasurementsKey) as string;
    const unbind = bindTrainingChoice(choice);
    localStorage.setItem(
      acceptedMeasurementsKey,
      everything.replace(DECISION_QUALITY_MEASUREMENT, "none"),
    );

    gradeLosingRetryAfter(() =>
      localStorage.setItem(acceptedMeasurementsKey, everything),
    );
    unbind();

    const sent = eventPayloads("drill_attempt_scored");

    expect(sent).toHaveLength(1);
    expect(JSON.stringify(sent)).not.toMatch(/loss|is_optimal/u);
  });
});
