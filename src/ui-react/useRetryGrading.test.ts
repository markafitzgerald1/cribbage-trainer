import {
  type PendingRetry,
  claimPendingRetry,
  pendingRetriesKey,
  savePendingRetry,
  updatePendingRetry,
} from "../ui/pendingRetries";
import { describe, expect, it, jest } from "@jest/globals";
import {
  elapse,
  storedGrades,
  withFakeTimers,
  withRefusedKey,
} from "./usePracticeDrill.test.common";
import { SIDECAR_SETTLE_TIMEOUT_MS } from "./useUncertainty";
import type { SettledAdmission } from "../ui/recordedAdmission";
import { bindTrainingChoice } from "../ui/trainingTelemetry";
import { clearDiscardTally } from "../ui/discardTally";
import { eventPayloads } from "./Trainer.test.common";
import { renderHook } from "@testing-library/react";
import { storeAnalyticsChoice } from "../ui/analyticsConsent";
import { useRetryGrading } from "./useRetryGrading";

const WITHIN_NOISE: SettledAdmission = {
  basis: "sampling-noise-v1",
  eligible: false,
};
const EXACT_MISS: SettledAdmission = {
  basis: "exact-fallback-v1",
  eligible: true,
};
const AFTER_GRACE_MS = SIDECAR_SETTLE_TIMEOUT_MS + 1000;
const EXACT_FAILURE = ["exact-v1", "failure"];
const NOISE_SUCCESS = ["sampling-noise-v1", "success"];

const retryOf = (handKey: string, discardKey: string): PendingRetry => ({
  admission: "pending",
  at: 1,
  consented: false,
  discardKey,
  expectedPointsLoss: 1.5,
  handKey,
  isOptimal: false,
  previousDiscardLoss: 2,
  qualityConsented: false,
  tableIdentity: null,
});
const dealerRetry = retryOf("5H,6H,7H,8H,9H,10H|Dealer", "5H,6H");
const poneRetry = retryOf("2C,3D,4S,5H,6C,7D|Pone", "2C,3D");

// A page that finds these left by an earlier one.
const grading = (...left: readonly PendingRetry[]) => {
  clearDiscardTally();
  left.forEach(savePendingRetry);
  return renderHook(() => useRetryGrading()).result.current;
};

// Two of one hand's retries, made just now, so a recovering page waits out their owner.
const retriesJustMade = (): readonly [PendingRetry, PendingRetry] => [
  { ...dealerRetry, at: Date.now() },
  { ...dealerRetry, at: Date.now() + 1, discardKey: "7H,8H" },
];

describe("useRetryGrading", () => {
  it("keeps an earlier drill's timer from canceling or doubling a later drill's", () => {
    const [first, second] = [jest.fn(), jest.fn()];
    withFakeTimers(() => {
      const retries = grading();
      retries.submit(dealerRetry, () => EXACT_MISS, first);
      retries.reset();
      retries.submit(poneRetry, () => EXACT_MISS, second);
      retries.submit(
        { ...poneRetry, admission: WITHIN_NOISE },
        () => EXACT_MISS,
        second,
      );
      elapse(AFTER_GRACE_MS);
    });

    expect([first.mock.calls.length, second.mock.calls.length]).toStrictEqual([
      0, 1,
    ]);
    expect(storedGrades()).toStrictEqual([NOISE_SUCCESS, EXACT_FAILURE]);
  });

  it("waits out the owner from when a retry was stored, not when it was checked", () => {
    withFakeTimers(() => {
      grading({ ...dealerRetry, at: Date.now() - AFTER_GRACE_MS });
      elapse(SIDECAR_SETTLE_TIMEOUT_MS);
    });

    expect(storedGrades()).toHaveLength(0);
  });

  // Graded already, but queued behind an earlier retry of its hand.
  it("reports no queued retry that storage refused to hold", () => {
    const unbind = bindTrainingChoice(storeAnalyticsChoice(true));
    window.dataLayer = [];
    withFakeTimers(() => {
      const retries = grading();
      const submit = (retry: PendingRetry) => {
        retries.submit(retry, () => EXACT_MISS, jest.fn());
      };
      const granted = { ...dealerRetry, consented: true };
      submit(granted);
      retries.reset();
      withRefusedKey(pendingRetriesKey, () => {
        submit({ ...granted, admission: EXACT_MISS, discardKey: "7H,8H" });
      });
      elapse(AFTER_GRACE_MS * 2);
    });
    unbind();

    expect(eventPayloads("drill_attempt_scored")).toHaveLength(1);
  });

  it("starts with a stored time that is not a number", () => {
    clearDiscardTally();
    localStorage.setItem(
      pendingRetriesKey,
      JSON.stringify([
        { ...dealerRetry, queuedAt: { toString: null, valueOf: null } },
      ]),
    );

    expect(() => renderHook(() => useRetryGrading())).not.toThrow();
  });

  it("takes the verdict at the sidecars' deadline, not after the grace", () => {
    let judged = EXACT_MISS;
    withFakeTimers(() => {
      grading().submit(dealerRetry, () => judged, jest.fn());
      elapse(SIDECAR_SETTLE_TIMEOUT_MS);
      judged = WITHIN_NOISE;
      elapse(AFTER_GRACE_MS);
    });

    expect(storedGrades()).toStrictEqual([["exact-v1", "failure"]]);
  });

  it.each([
    {
      name: "not yet during the grace",
      recorded: 0,
      waited: SIDECAR_SETTLE_TIMEOUT_MS + 100,
    },
    { name: "once the grace has passed", recorded: 1, waited: AFTER_GRACE_MS },
  ])("grades $name", ({ recorded, waited }) => {
    withFakeTimers(() => {
      grading().submit(dealerRetry, () => EXACT_MISS, jest.fn());
      elapse(waited);
    });

    expect(storedGrades()).toHaveLength(recorded);
  });

  it.each([
    {
      grades: [NOISE_SUCCESS],
      name: "keeps the verdict a retry left by an earlier page already had",
      page: () => {
        grading({ ...dealerRetry, admission: WITHIN_NOISE });
      },
    },
    {
      grades: [EXACT_FAILURE, NOISE_SUCCESS],
      name: "keeps a verdict the owning page saved after this one read it",
      page: () => {
        const [first, second] = retriesJustMade();
        grading(first, second);
        updatePendingRetry({ ...second, admission: WITHIN_NOISE });
      },
    },
    {
      grades: [EXACT_FAILURE, EXACT_FAILURE],
      name: "keeps the verdict the screen showed while an earlier retry waits",
      page: () => {
        const [earlier, later] = retriesJustMade();
        const retries = grading(earlier);
        let judged = EXACT_MISS;
        const submit = (retry: PendingRetry) =>
          retries.submit(retry, () => judged, jest.fn());
        submit(later);
        submit({ ...later, admission: EXACT_MISS });
        judged = WITHIN_NOISE;
      },
    },
    {
      grades: [],
      name: "records nothing for a retry the owning page recorded since",
      page: () => {
        const [first] = retriesJustMade();
        grading(first);
        claimPendingRetry(first);
      },
    },
    {
      grades: [EXACT_FAILURE, EXACT_FAILURE],
      name: "records another discard of the hand logged in the same millisecond",
      page: () => {
        const miss = { ...dealerRetry, admission: EXACT_MISS };
        grading(miss);
        elapse(AFTER_GRACE_MS);
        savePendingRetry({ ...miss, discardKey: "7H,8H" });
        renderHook(() => useRetryGrading());
      },
    },
    // The tally write lands and the removal does not, so it is still waiting.
    {
      grades: [EXACT_FAILURE],
      name: "records a retry once when storage would not let go of it",
      page: () => {
        grading({ ...dealerRetry, admission: EXACT_MISS });
        withRefusedKey(pendingRetriesKey, () => {
          elapse(AFTER_GRACE_MS);
        });
        renderHook(() => useRetryGrading());
      },
    },
  ])("$name", ({ grades, page }) => {
    withFakeTimers(() => {
      page();
      elapse(AFTER_GRACE_MS * 2);
    });

    expect(storedGrades()).toStrictEqual(grades);
  });
});
