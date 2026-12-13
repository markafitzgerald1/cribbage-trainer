import {
  bindTrainingChoice,
  practiceCommit,
  reportRetry,
  watchTableLoad,
} from "./trainingTelemetry";
import { clearAnalyticsChoice, storeAnalyticsChoice } from "./analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";

const bindTraining = () => {
  const layer: unknown[] = [];
  window.dataLayer = layer;
  return { layer, unbind: bindTrainingChoice(storeAnalyticsChoice(true)) };
};

jest.mock<typeof import("./privacyPolicyVersion")>(
  "./privacyPolicyVersion",
  () => Object.freeze({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);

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
      { target: "tables" },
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
    tableIdentity: null,
  } as const;

  it("omits elapsed time when the first attempt predates tracking", () => {
    const { layer, unbind } = bindTraining();
    reportRetry(
      { ...previousRecord, practiceNonce: crypto.randomUUID() },
      detail,
      1.5,
    );
    unbind();

    const [, , mastery] = Array.from(layer.at(1) as ArrayLike<unknown>);

    expect(mastery).toHaveProperty("attempts_to_mastery", 2);
    expect(mastery).not.toHaveProperty("seconds_to_mastery");
  });

  it("keeps a legacy record without a nonce off the event stream", () => {
    const { layer, unbind } = bindTraining();
    reportRetry(previousRecord, detail, 1.5);
    unbind();

    expect(layer).toStrictEqual([]);
  });
});
