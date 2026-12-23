import {
  type Harness,
  elapseDeadline,
  pendingRetry,
  reload,
  renderVerdict,
  withFakeTimers,
} from "./usePracticeDrill.test.common";
import { describe, expect, it } from "@jest/globals";
import { bindTrainingChoice } from "../ui/trainingTelemetry";
import { eventPayloads } from "./Trainer.test.common";
import { exactAdmission } from "../ui/recordedAdmission";
import { revokePendingConsent } from "../ui/pendingRetries";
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

describe("a waiting retry whose permission another tab withdrew", () => {
  it.each([
    {
      name: "its verdict arrives on screen",
      settle: (harness: Harness) => {
        renderVerdict(harness, exactAdmission(false));
      },
    },
    { name: "its deadline passes", settle: elapseDeadline },
  ])("is not reported when $name", ({ settle }) => {
    const unbind = bindChoice(true);
    withFakeTimers(() => {
      const harness = pendingRetry(() => exactAdmission(false));
      revokePendingConsent();
      settle(harness);
    });
    unbind();

    expect(eventPayloads("drill_attempt_scored")).toStrictEqual([]);
  });
});
