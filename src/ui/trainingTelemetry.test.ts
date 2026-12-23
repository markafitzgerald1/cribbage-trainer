import {
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
} from "./analyticsConsent";
import {
  bindTrainingChoice,
  practiceCommit,
  reportRetry,
  watchTableLoad,
} from "./trainingTelemetry";
import { describe, expect, it, jest } from "@jest/globals";
import { whileReadsFail } from "./blockedStorage.test.common";

const bindTraining = (choose = () => storeAnalyticsChoice(true)) => {
  const layer: unknown[] = [];
  window.dataLayer = layer;
  return { layer, unbind: bindTrainingChoice(choose()) };
};

const declineDiscardQuality = () => {
  const accepted = localStorage.getItem(acceptedMeasurementsKey) as string;
  localStorage.setItem(
    acceptedMeasurementsKey,
    accepted.replace(DECISION_QUALITY_MEASUREMENT, "none"),
  );
};

// The page keeps its own refusal even after another tab has stored a grant.
const choiceDecliningQualityHereOnly = () => {
  storeAnalyticsChoice(true);
  const accepted = localStorage.getItem(acceptedMeasurementsKey) as string;
  declineDiscardQuality();
  const choice = readAnalyticsChoice();
  localStorage.setItem(acceptedMeasurementsKey, accepted);
  return choice;
};

describe("watchTableLoad", () => {
  it("reports a failed table load with only the fixed target", async () => {
    clearAnalyticsChoice();
    const { layer, unbind } = bindTraining();
    const result = Promise.reject(new Error("AH,2H"));

    expect(Object.is(watchTableLoad(result), result)).toBe(true);

    await expect(result).rejects.toThrow("AH,2H");

    unbind();

    expect(layer).toHaveLength(1);
    expect(Array.from(layer[0] as IArguments)).toStrictEqual([
      "event",
      "load_failed",
      { failed_data: "tables" },
    ]);
  });

  it("leaves the artifact result intact when telemetry cannot read storage", async () => {
    const { unbind } = bindTraining();
    const read = jest
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("storage unavailable");
      });

    try {
      expect(practiceCommit().consented).toBe(false);
      await expect(
        watchTableLoad(Promise.reject(new Error("artifact unavailable"))),
      ).rejects.toThrow("artifact unavailable");
    } finally {
      read.mockRestore();
      unbind();
    }

    expect(window.dataLayer).toBeDefined();
  });
});

describe("reportRetry", () => {
  const previousRecord = {
    attempts: 2,
    consecutiveSuccesses: 2,
    handKey: "5H,6H,7H,8H,9H,10H|Dealer",
    lastAttemptAt: 3,
    masteredAt: 2,
    totalWrongLoss: 0,
    wrong: 0,
  };
  const detail = {
    basis: "exact-v1",
    discardKey: "5H,6H",
    expectedPointsLoss: 0,
    isOptimal: true,
    outcome: "success",
    qualityAtCommit: true,
    tableIdentity: null,
  } as const;

  const reportMasteringRetry = (
    qualityGranted: boolean,
    around = (report: () => void) => report(),
  ) => {
    const { layer, unbind } = bindTraining();
    if (!qualityGranted) declineDiscardQuality();
    around(() =>
      reportRetry(
        { ...previousRecord, practiceNonce: crypto.randomUUID() },
        detail,
        1.5,
      ),
    );
    unbind();
    return layer;
  };

  const failingRead = (nth: number) => (report: () => void) => {
    let reads = 0;
    whileReadsFail(() => {
      reads += 1;
      return reads === nth;
    }, report);
  };

  it.each(Array.from({ length: 24 }, (_, index) => index + 1))(
    "never splits a practice loss pair when storage read %i fails",
    (nth) => {
      clearAnalyticsChoice();

      const pairs = reportMasteringRetry(true, failingRead(nth)).map(
        (command) => {
          const params = Array.from(command as ArrayLike<unknown>)[2] as object;
          return [
            ["expected_points_loss", "initial_expected_points_loss"],
            ["is_optimal", "total_wrong_loss"],
          ].map((keys) => keys.some((key) => Object.hasOwn(params, key)));
        },
      );

      expect(pairs.filter(([first, second]) => first !== second)).toStrictEqual(
        [],
      );
    },
  );

  it("omits elapsed time when the first attempt predates tracking", () => {
    const layer = reportMasteringRetry(true);

    const [, , mastery] = Array.from(layer.at(1) as ArrayLike<unknown>);

    expect(mastery).toHaveProperty("attempts_to_mastery", 2);
    expect(mastery).not.toHaveProperty("seconds_to_mastery");
  });

  it.each([
    { granted: true, quality: "allowed" },
    { granted: false, quality: "declined" },
  ])(
    "sends practice losses only when discard quality is $quality",
    ({ granted }) => {
      clearAnalyticsChoice();
      const layer = reportMasteringRetry(granted);

      const [retry, mastery] = layer.map(
        (command) => Array.from(command as ArrayLike<unknown>)[2],
      );

      expect(retry).toHaveProperty("retry_outcome", "success");
      expect(mastery).toHaveProperty("attempts_to_mastery", 2);
      expect(
        [
          [retry, "expected_points_loss"],
          [retry, "is_optimal"],
          [mastery, "initial_expected_points_loss"],
          [mastery, "total_wrong_loss"],
        ].map(([params, key]) =>
          Object.hasOwn(params as object, key as string),
        ),
      ).toStrictEqual([granted, granted, granted, granted]);
    },
  );

  const retryOnce = (qualityAtCommit: boolean) =>
    reportRetry(
      { ...previousRecord, practiceNonce: crypto.randomUUID() },
      { ...detail, qualityAtCommit },
      1.5,
    );

  it.each([
    {
      choose: choiceDecliningQualityHereOnly,
      name: "this page declined",
      qualityAtCommit: true,
    },
    {
      choose: () => storeAnalyticsChoice(true),
      name: "for a retry chosen before quality permission",
      qualityAtCommit: false,
    },
  ])("sends no points lost $name", ({ choose, qualityAtCommit }) => {
    clearAnalyticsChoice();
    const { layer, unbind } = bindTraining(choose);
    retryOnce(qualityAtCommit);
    unbind();

    expect(JSON.stringify(layer)).not.toMatch(/loss|is_optimal/u);
    expect(layer).toHaveLength(2);
  });

  it("sends no retry once the trainer has let go of its choice", () => {
    clearAnalyticsChoice();
    const { layer, unbind } = bindTraining();
    unbind();
    retryOnce(true);

    expect(layer).toStrictEqual([]);
  });

  it("keeps a legacy record without a nonce off the event stream", () => {
    const { layer, unbind } = bindTraining();
    reportRetry(previousRecord, detail, 1.5);
    unbind();

    expect(layer).toStrictEqual([]);
  });
});
