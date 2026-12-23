/* jscpd:ignore-start */
import {
  DECISION_QUALITY_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  acceptedMeasurementsKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  SIX_HEARTS_HAND,
  clickTrainerButton,
  createRoleRandomValues,
  createSequenceGenerator,
  lastDiscardScorePayload,
  renderCurrentTrainerWithTelemetry,
  renderTrainerWithInitialProps,
  selectFirstTwoCards,
  setAnalysisTables,
  withHeldCribTable,
  writeInSameOriginFrame,
} from "./Trainer.test.common";
import {
  clearDiscardTally,
  readTallyForDisplay,
  recordDiscardDecision,
} from "../ui/discardTally";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { RECORDED_OPTIMAL } from "./discardTallyNoise.test.common";
import { SortOrder } from "../ui/SortOrder";
import { trackEvent } from "../ui/trackEvent";
/* jscpd:ignore-end */

jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({
    PRIVACY_POLICY_VERSION: "9999-12-31",
  }),
);

const start = (
  consent: boolean | null,
  seedTally?: () => void,
  {
    initialVisibility = "visible",
    isSeededSession = false,
  }: {
    initialVisibility?: DocumentVisibilityState;
    isSeededSession?: boolean;
  } = {},
) => {
  jest.restoreAllMocks();
  window.history.replaceState(null, "", "/");
  clearAnalyticsChoice();
  clearDiscardTally();
  seedTally?.();
  if (consent !== null) {
    storeAnalyticsChoice(consent);
  }
  window.dataLayer = [];
  setAnalysisTables();
  let now = 0;
  jest.spyOn(performance, "now").mockImplementation(() => now);
  const visibility = jest.spyOn(document, "visibilityState", "get");
  visibility.mockReturnValue(initialVisibility);
  const view = renderTrainerWithInitialProps({
    generateRandomNumber: createSequenceGenerator(
      createRoleRandomValues([0.49, 0.5]),
    ),
    initialSortOrder: SortOrder.Ascending,
    isSeededSession,
    trackEvent,
  });
  return {
    setTime: (time: number) => {
      now = time;
    },
    show: (state: DocumentVisibilityState) => {
      visibility.mockReturnValue(state);
      fireEvent(document, new Event("visibilitychange"));
    },
    view,
  };
};

const startHidden = () =>
  start(true, () => null, { initialVisibility: "hidden" });

const decidedNote = () =>
  screen.queryByText(/^Decided in/u)?.textContent ?? null;

const openTimedDrill = () => {
  clickTrainerButton(/^Practice queue$/u);
  clickTrainerButton(/^Practice this$/u);
};

const toggleCard = (index: number) =>
  fireEvent.click(screen.getAllByRole("checkbox")[index]!);

const reviseDiscard = () => {
  toggleCard(1);
  toggleCard(2);
};

const selectBeforeScoring = () => {
  selectFirstTwoCards();

  expect(lastDiscardScorePayload()).toBeUndefined();
};

const withdrawTimingInFrame = () =>
  writeInSameOriginFrame(
    acceptedMeasurementsKey,
    [DECISION_QUALITY_MEASUREMENT, DISCARD_SORT_ORDER_MEASUREMENT].join(","),
  );

const withdrawBeforeCompletion = async () => {
  const grants = localStorage.getItem(acceptedMeasurementsKey)!;
  await withdrawTimingInFrame();
  selectFirstTwoCards();
  await writeInSameOriginFrame(acceptedMeasurementsKey, grants);
};

const withdrawAfterCompletion = async () => {
  selectFirstTwoCards();
  await withdrawTimingInFrame();
};

const firstRecordedTime = () =>
  readTallyForDisplay().records[0]?.decisionActiveMs;

const scoringFinished = () => screen.findByRole("table", {}, { timeout: 8000 });
const finishScoringAfter = (interact: () => Promise<void> | void) =>
  withHeldCribTable(interact, scoringFinished);

const waitForBack = (landed: () => void) => {
  window.history.back();
  return waitFor(landed, { timeout: 8000 });
};

const firstScoreFrom = (
  handStartSource: "drill" | "initial" | "manual",
  generatedFromSeed: boolean,
) => {
  const score = lastDiscardScorePayload();

  expect(score).toMatchObject({
    generated_from_seed: generatedFromSeed,
    hand_start_source: handStartSource,
    is_first_analysis: true,
  });

  return score;
};

const recordTimedBestChoice = () => {
  recordDiscardDecision({ ...RECORDED_OPTIMAL, decisionActiveMs: 12600 });
};

const expectDeepLinkScoreWithoutDuration = () => {
  expect(lastDiscardScorePayload()).toHaveProperty("source", "deeplink");
  expect(lastDiscardScorePayload()).not.toHaveProperty("decision_active_ms");
};

describe("discard fluency", () => {
  it("lets the player drill a timed best choice without treating it as a mistake", async () => {
    start(false, recordTimedBestChoice);

    clickTrainerButton(/^Practice queue$/u);

    expect(
      screen.getByRole("radio", { checked: true, name: "Longest time" }),
    ).toBeTruthy();
    expect(screen.getByText("Decision time: 12.6 s")).toBeTruthy();
    expect(screen.getByText("Error rate: 0%")).toBeTruthy();

    clickTrainerButton(/^Practice this$/u);

    expect(screen.getByText("Earlier decision time: 12.6 s")).toBeTruthy();

    selectFirstTwoCards();
    clickTrainerButton(/^Check discard$/u);
    const verdict = await screen.findByText(
      /points behind the best choice with current tables\./u,
    );

    expect(verdict).toBeTruthy();
  });

  it("shows how long this hand's first discard took until it is revised", () => {
    const board = start(false);
    const beforeChoosing = decidedNote();
    // A region mounted together with its text is often not announced.
    const alreadyLive = [...document.querySelectorAll("[aria-live='polite']")];
    board.setTime(4200);
    selectFirstTwoCards();
    const decidedText = decidedNote();
    const announced = screen
      .getByText(/^Decided in/u)
      .closest("[aria-live='polite']");
    toggleCard(1);
    const whileRevising = decidedNote();
    toggleCard(2);

    expect(alreadyLive).toContain(announced);
    expect([
      beforeChoosing,
      decidedText,
      whileRevising,
      decidedNote(),
    ]).toStrictEqual([null, "Decided in 4.2 s", null, null]);
  });

  it("holds the time back until the analytics question is answered", () => {
    const board = start(null);
    board.setTime(4200);
    selectFirstTwoCards();
    const whileAsked = decidedNote();
    clickTrainerButton(/^Decline$/u);

    expect([whileAsked, decidedNote()]).toStrictEqual([
      null,
      "Decided in 4.2 s",
    ]);
  });

  it("drops the time when another hand is dealt", () => {
    const board = start(false);
    board.setTime(4200);
    selectFirstTwoCards();
    const decided = decidedNote();
    clickTrainerButton(/^Deal$/u);

    expect([decided, decidedNote()]).toStrictEqual(["Decided in 4.2 s", null]);
  });

  it("keeps this hand's time off the board during a practice drill", () => {
    start(false, recordTimedBestChoice);
    openTimedDrill();
    selectFirstTwoCards();

    expect(window.history.state).toHaveProperty("decisionActiveMs", 0);
    expect(decidedNote()).toBeNull();
  });

  it("keeps timing off the first score of a practice drill", () => {
    const board = start(true, recordTimedBestChoice);
    board.setTime(500);
    openTimedDrill();
    board.setTime(1750);
    selectFirstTwoCards();
    clickTrainerButton(/^Check discard$/u);

    expect(window.history.state).toHaveProperty("decisionActiveMs", 1250);
    expect(firstScoreFrom("drill", false)).not.toHaveProperty(
      "decision_active_ms",
    );
  });

  it("preserves a measured zero when a hand has never been visible", () => {
    const board = startHidden();
    board.setTime(22000);
    selectFirstTwoCards();

    expect(lastDiscardScorePayload()).toHaveProperty("decision_active_ms", 0);
  });

  it("does not time a revised choice after the first analysis", () => {
    const board = start(true);
    board.setTime(4);
    selectFirstTwoCards();
    reviseDiscard();

    expect(lastDiscardScorePayload()).toHaveProperty("analysis_index", 2);
    expect(lastDiscardScorePayload()).not.toHaveProperty("decision_active_ms");
    expect(readTallyForDisplay().records[0]).toHaveProperty(
      "decisionActiveMs",
      4,
    );
  });

  it("keeps completed decisions from external history entries free of timing", () => {
    const { view } = start(true);
    selectFirstTwoCards();
    const completed = window.location.search;
    view.unmount();
    window.history.replaceState(null, "", completed);
    window.dataLayer = [];
    renderCurrentTrainerWithTelemetry();

    expectDeepLinkScoreWithoutDuration();
  });

  it("leaves an incomplete hand from an external link without a time", () => {
    const { view } = start(true);
    view.unmount();
    window.history.replaceState(
      null,
      "",
      `?hand=${SIX_HEARTS_HAND}&role=dealer`,
    );
    renderCurrentTrainerWithTelemetry();
    selectFirstTwoCards();

    expect(window.history.state).toHaveProperty("decisionActiveMs", null);
    expect(lastDiscardScorePayload()).not.toHaveProperty("decision_active_ms");
  });

  it("records visible time at selection even when consent is declined and analysis waits", async () => {
    const board = start(false);
    await finishScoringAfter(() => {
      board.setTime(1000);
      board.show("hidden");
      board.setTime(51000);
      board.show("visible");
      board.setTime(53250.5);
      selectFirstTwoCards();
      board.setTime(90000);
    });

    expect(readTallyForDisplay().records[0]).toHaveProperty(
      "decisionActiveMs",
      3250.5,
    );
    await expect(screen.findAllByText("3.3 s")).resolves.toHaveLength(2);
    expect(window.dataLayer).toStrictEqual([]);
  });

  it("sends the raw number for a fresh deal after the timing grant", () => {
    const board = start(true);
    board.setTime(4000);
    clickTrainerButton(/^Deal$/u);
    board.setTime(705004.5);
    selectFirstTwoCards();

    expect(lastDiscardScorePayload()).toHaveProperty(
      "decision_active_ms",
      701004.5,
    );
  });

  it("keeps timing off the first score of a seeded hand", () => {
    const board = start(true, () => null, { isSeededSession: true });
    board.setTime(2500);
    selectFirstTwoCards();

    expect(window.history.state).toHaveProperty("decisionActiveMs", 2500);
    expect(firstScoreFrom("initial", true)).not.toHaveProperty(
      "decision_active_ms",
    );
  });

  it("sends the stamped time when Back preserves the exposure before scoring", async () => {
    const board = start(true);
    fireEvent.click(screen.getByRole("radio", { name: "Ascending" }));
    await finishScoringAfter(async () => {
      board.setTime(2500);
      selectBeforeScoring();

      fireEvent.click(screen.getByRole("radio", { name: "DealOrder" }));
      await waitForBack(() => {
        expect(screen.getByRole("radio", { name: "Ascending" })).toHaveProperty(
          "checked",
          true,
        );
      });
    });

    expect(lastDiscardScorePayload()).toMatchObject({
      decision_active_ms: 2500,
      is_first_analysis: true,
      sort_order: "ascending",
      source: "interactive",
    });
    expect(readTallyForDisplay().records[0]).toHaveProperty(
      "decisionActiveMs",
      2500,
    );
  });

  it("restores local time without sending it and cancels the hand left by Back", async () => {
    const board = start(true);
    await finishScoringAfter(async () => {
      board.setTime(2500);
      selectFirstTwoCards();
      clickTrainerButton(/^Deal$/u);
      board.setTime(7000);
      await waitForBack(() => {
        expect(
          screen.getAllByRole("checkbox", { checked: false }),
        ).toHaveLength(2);
      });
    });

    expect(lastDiscardScorePayload()).toHaveProperty("source", "history");
    expect(lastDiscardScorePayload()).not.toHaveProperty("decision_active_ms");
    expect(window.history.state).toHaveProperty("decisionActiveMs", 2500);

    const keptCard = screen.getAllByRole("checkbox", { checked: true })[0]!;
    fireEvent.click(screen.getAllByRole("checkbox", { checked: false })[0]!);
    fireEvent.click(keptCard);

    expect(window.history.state).toHaveProperty("decisionActiveMs", null);
  });

  it("sends no time for a history entry that records no timing grant", async () => {
    const board = start(true);
    await finishScoringAfter(() => {
      board.setTime(2500);
      selectFirstTwoCards();
      const older = { ...(window.history.state as object) };
      Reflect.deleteProperty(older, "decisionTimeConsented");
      window.history.replaceState(older, "");
      board.view.unmount();
      renderCurrentTrainerWithTelemetry();
    });

    expectDeepLinkScoreWithoutDuration();
  });

  it("reports the time only once across reloads of a scored hand", () => {
    const board = start(true);
    board.setTime(1250);
    selectFirstTwoCards();

    expect(lastDiscardScorePayload()).toMatchObject({
      decision_active_ms: 1250,
      source: "interactive",
    });

    board.view.unmount();
    const reload = renderCurrentTrainerWithTelemetry();
    expectDeepLinkScoreWithoutDuration();
    reload.unmount();
    renderCurrentTrainerWithTelemetry();
    expectDeepLinkScoreWithoutDuration();

    expect(firstRecordedTime()).toBe(1250);
    expect(window.history.state).toHaveProperty("decisionActiveMs", 1250);
  });

  it.each<{ complete: () => void | Promise<void>; granted: boolean }>([
    { complete: selectBeforeScoring, granted: true },
    { complete: withdrawBeforeCompletion, granted: false },
  ])(
    "keeps time local when reloading before scoring (grant: $granted)",
    async ({ complete, granted }) => {
      const board = startHidden();
      await finishScoringAfter(async () => {
        await complete();
        fireEvent.click(screen.getByRole("radio", { name: "DealOrder" }));
        board.view.unmount();
        renderCurrentTrainerWithTelemetry().unmount();
        renderCurrentTrainerWithTelemetry();
      });

      expectDeepLinkScoreWithoutDuration();

      expect(lastDiscardScorePayload()).toHaveProperty(
        "is_first_analysis",
        false,
      );
      expect(window.history.state).toHaveProperty("decisionActiveMs", 0);
      expect(window.history.state).toHaveProperty(
        "decisionTimeConsented",
        granted,
      );
    },
  );

  it.each([
    { complete: withdrawBeforeCompletion, when: "before" },
    { complete: withdrawAfterCompletion, when: "after" },
  ])(
    "honors timing-only withdrawal from another same-origin context $when completion",
    async ({ complete }) => {
      const board = start(true);
      board.setTime(2222);
      await finishScoringAfter(complete);

      const score = lastDiscardScorePayload();

      expect(score).toHaveProperty("sort_order", "ascending");
      expect(score).not.toHaveProperty("decision_active_ms");
      expect(firstRecordedTime()).toBe(2222);
    },
  );

  it("keeps the old score when timing consent arrives after the decision", async () => {
    const board = start(true);
    localStorage.setItem(acceptedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
    // Remount under the earlier answer so the real Trainer choice lacks timing consent.
    board.view.unmount();
    window.history.replaceState(null, "", "/");
    localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");
    renderTrainerWithInitialProps({ trackEvent });

    await finishScoringAfter(() => {
      board.setTime(4000);
      selectFirstTwoCards();
      clickTrainerButton(/^Accept$/u);
    });

    expect(lastDiscardScorePayload()).toHaveProperty("is_first_analysis", true);
    expect(lastDiscardScorePayload()).not.toHaveProperty("decision_active_ms");
  });
});
