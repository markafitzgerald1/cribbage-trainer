import { bindTrainingChoice, loadUnreported } from "../ui/trainingTelemetry";
import {
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import { CRIB_UNCERTAINTY_CONTRACT } from "./cribUncertainty";
import { createPegLinesLoader } from "./pegLinesLoader";
import { createUncertaintyLoader } from "./uncertaintyLoader";
import { loadTable as loadCribTable } from "./expectedCribPointsTableLoader";
import { loadTable as loadPlayTable } from "./expectedPlayPointsTableLoader";

const unavailable = () => {
  throw new Error("Offline");
};

jest.mock<typeof import("./expectedCribPointsTable.json")>(
  "./expectedCribPointsTable.json",
  () => unavailable(),
);
jest.mock<typeof import("./expectedPlayPointsTable.json")>(
  "./expectedPlayPointsTable.json",
  () => unavailable(),
);

const withConsentedLayer = async (load: () => Promise<void>) => {
  clearAnalyticsChoice();
  const layer: unknown[] = [];
  window.dataLayer = layer;
  const unbind = bindTrainingChoice(storeAnalyticsChoice(true));
  try {
    await load();
    return layer.map((entry) => Array.from(entry as ArrayLike<unknown>));
  } finally {
    unbind();
  }
};

const rejectRequest = () => Promise.reject(new Error("Offline"));

const tablesFailed = ["event", "load_failed", { failed_data: "tables" }];

describe("artifact load telemetry", () => {
  it.each([
    { load: loadCribTable, name: "crib" },
    { load: loadPlayTable, name: "play" },
  ])(
    "reports one $name means failure for a shared request",
    async ({ load }) => {
      const events = await withConsentedLayer(async () => {
        const request = load();

        expect(Object.is(load(), request)).toBe(true);
        await expect(request).rejects.toThrow("Offline");
      });

      expect(events).toStrictEqual([tablesFailed]);
    },
  );

  it("counts one outage once for both means files, and again on a retry", async () => {
    const events = await withConsentedLayer(async () => {
      await Promise.allSettled([loadCribTable(), loadPlayTable()]);
      await Promise.allSettled([loadCribTable(), loadPlayTable()]);
    });

    expect(events).toStrictEqual(Array.from({ length: 2 }, () => tablesFailed));
  });

  it("counts one outage once for both uncertainty files", async () => {
    const events = await withConsentedLayer(async () => {
      await Promise.all(
        [rejectRequest, rejectRequest].map((request) =>
          createUncertaintyLoader(
            request,
            CRIB_UNCERTAINTY_CONTRACT,
          ).loadUncertainty(),
        ),
      );
    });

    expect(events).toStrictEqual([
      ["event", "load_failed", { failed_data: "uncertainty" }],
    ]);
  });

  it("reports only the trainer's own load when play has one in flight", async () => {
    const load = () =>
      createUncertaintyLoader(
        rejectRequest,
        CRIB_UNCERTAINTY_CONTRACT,
      ).loadUncertainty();
    const eventCounts: number[] = [];
    await withConsentedLayer(async () => {
      await loadUnreported(load);
      eventCounts.push(window.dataLayer!.length);
      await Promise.all([loadUnreported(load), load()]);
      eventCounts.push(window.dataLayer!.length);
    });

    expect(eventCounts).toStrictEqual([0, 1]);
  });

  it("reports nothing once the trainer has let go of its choice", async () => {
    const layer = await withConsentedLayer(() => Promise.resolve());
    await Promise.allSettled([loadCribTable()]);

    expect([layer, window.dataLayer]).toStrictEqual([[], []]);
  });

  it.each([
    {
      load: () => createPegLinesLoader(rejectRequest).loadPegLines,
      name: "an unreachable opening plays file",
      target: "opening_plays",
    },
    {
      load: () =>
        createPegLinesLoader(() => Promise.resolve({ schema: "invalid" }))
          .loadPegLines,
      name: "a malformed opening plays file",
      target: "opening_plays",
    },
    {
      load: () =>
        createUncertaintyLoader(rejectRequest, CRIB_UNCERTAINTY_CONTRACT)
          .loadUncertainty,
      name: "an unreachable uncertainty file",
      target: "uncertainty",
    },
  ])(
    "reports $name only once for a shared request",
    async ({ load, target }) => {
      const requestFile = load();
      const events = await withConsentedLayer(async () => {
        const pending = requestFile();

        expect(Object.is(requestFile(), pending)).toBe(true);
        await expect(pending).resolves.toBeNull();
      });

      expect(events).toStrictEqual([
        ["event", "load_failed", { failed_data: target }],
      ]);
    },
  );
});
