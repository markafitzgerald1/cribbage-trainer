import {
  type Harness,
  elapseDeadline,
  pendingRetry,
  reload,
  renderVerdict,
  withFakeTimers,
  withRefusedKey,
} from "./usePracticeDrill.test.common";
import { describe, expect, it } from "@jest/globals";
import { pendingRetriesKey, revokePendingConsent } from "../ui/pendingRetries";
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

// The pending retry's permission is withdrawn before it settles.
const withdrawThen = (settle: (harness: Harness) => void) => () => {
  const harness = pendingRetry(() => exactAdmission(false));
  revokePendingConsent();
  settle(harness);
};

describe("a waiting retry that a withdrawal did or could not reach", () => {
  it.each([
    {
      name: "another tab withdrew before its verdict arrived on screen",
      run: withdrawThen((harness) => {
        renderVerdict(harness, exactAdmission(false));
      }),
    },
    {
      name: "another tab withdrew before its deadline passed",
      run: withdrawThen(elapseDeadline),
    },
    {
      // No withdrawal could reach it.
      name: "storage refused to hold it",
      run: () => {
        withRefusedKey(pendingRetriesKey, () => {
          pendingRetry(() => exactAdmission(false));
          elapseDeadline();
        });
      },
    },
    {
      name: "storage refused it and its verdict arrived on screen",
      run: () => {
        withRefusedKey(pendingRetriesKey, () => {
          const harness = pendingRetry(() => exactAdmission(false));
          renderVerdict(harness, exactAdmission(false));
        });
      },
    },
  ])("is not reported when $name", ({ run }) => {
    const unbind = bindChoice(true);
    withFakeTimers(run);
    unbind();

    expect(eventPayloads("drill_attempt_scored")).toStrictEqual([]);
  });
});
