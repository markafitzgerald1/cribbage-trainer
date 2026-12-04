import { bindTrainingChoice, watchTableLoad } from "./trainingTelemetry";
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
      await expect(
        watchTableLoad(Promise.reject(new Error("artifact unavailable"))),
      ).rejects.toThrow("artifact unavailable");
    } finally {
      read.mockRestore();
      unbind();
    }

    expect(window.dataLayer).toStrictEqual([]);
  });
});
