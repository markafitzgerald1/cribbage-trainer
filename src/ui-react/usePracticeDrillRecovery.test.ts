import { describe, expect, it } from "@jest/globals";
import {
  elapseDeadline,
  pendingRetry,
  reload,
  withFakeTimers,
} from "./usePracticeDrill.test.common";
import { bindTrainingChoice } from "../ui/trainingTelemetry";
import { eventPayloads } from "./Trainer.test.common";
import { exactAdmission } from "../ui/recordedAdmission";
import { storeAnalyticsChoice } from "../ui/analyticsConsent";

const bindChoice = (consented: boolean) => {
  window.dataLayer = [];
  return bindTrainingChoice(storeAnalyticsChoice(consented));
};

describe("a retry recovered after a reload", () => {
  it.each([
    { acceptedAtCommit: false, scored: 0 },
    { acceptedAtCommit: true, scored: 1 },
  ])(
    "is reported under the grant held at its commit ($acceptedAtCommit)",
    ({ acceptedAtCommit, scored }) => {
      const unbind = bindChoice(acceptedAtCommit);
      withFakeTimers(() => {
        pendingRetry(() => exactAdmission(false));
        bindChoice(true);
        reload();
        elapseDeadline();
      });
      unbind();

      expect(eventPayloads("drill_attempt_scored")).toHaveLength(scored);
    },
  );
});
