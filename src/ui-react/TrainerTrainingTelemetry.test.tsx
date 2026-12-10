import "@testing-library/jest-dom";
import {
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  TRAINING_MEASUREMENT,
  acceptedMeasurementsKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  OTHER_KEY,
  analysisOf,
  committedHarness,
  drillAndScore,
  elapse,
  seedMistake,
  setupHarness,
  withFakeTimers,
} from "./usePracticeDrill.test.common";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { clearDiscardTally, recordDiscardDecision } from "../ui/discardTally";
import {
  clickTrainerButton,
  eventPayloads,
  lastDiscardScorePayload,
  lastEventParams,
  renderCurrentTrainerWithTelemetry,
  renderTrainerWithInitialProps,
  selectFirstTwoCards,
  setAnalysisTables,
  withHeldCribTable,
  writeInSameOriginFrame,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { RECORDED_OPTIMAL } from "./discardTallyNoise.test.common";
import { SortOrder } from "../ui/SortOrder";
import { bindTrainingChoice } from "../ui/trainingTelemetry";
import { exactAdmission } from "../ui/recordedAdmission";
import { mockItemA } from "../ui/mistakeQueue.test.common";
import { parseHand } from "../game/Card";
import { trackEvent } from "../ui/trackEvent";

const renderTraining = (
  grantTraining = true,
  seed = seedMistake,
  {
    accepted = grantTraining ? null : [DECISION_QUALITY_MEASUREMENT],
    sendEvent = trackEvent,
  }: {
    accepted?: readonly string[] | null;
    sendEvent?: typeof trackEvent;
  } = {},
) => {
  window.history.replaceState(null, "", "/");
  clearAnalyticsChoice();
  clearDiscardTally();
  seed();
  storeAnalyticsChoice(true);
  if (accepted !== null) {
    localStorage.setItem(acceptedMeasurementsKey, accepted.join(","));
  }
  setAnalysisTables();
  window.dataLayer = [];
  return renderTrainerWithInitialProps({
    initialCards: parseHand("AH,2H,3H,4H,5H,6H"),
    initialSortOrder: SortOrder.Ascending,
    trackEvent: sendEvent,
  });
};

jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => Object.freeze({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);

const changeSharedTrainingGrant = (granted: boolean) =>
  writeInSameOriginFrame(
    acceptedMeasurementsKey,
    granted
      ? [DECISION_QUALITY_MEASUREMENT, TRAINING_MEASUREMENT].join(",")
      : DECISION_QUALITY_MEASUREMENT,
  );

const waitForAnalysis = () => screen.findByRole("table", {}, { timeout: 8000 });

const grantAfterCompletion = (alreadyGranted: boolean) =>
  alreadyGranted ? Promise.resolve() : changeSharedTrainingGrant(true);

const bindDrillHarness = (consented = true) => {
  window.dataLayer = [];
  return bindTrainingChoice(storeAnalyticsChoice(consented));
};

const openAndCloseEnterCards = () => {
  clickTrainerButton(/^Enter cards$/u);
  fireEvent.keyDown(window, { key: "Escape" });
};

const finishTrainingDecision = (afterCompletion: () => Promise<void> | void) =>
  withHeldCribTable(() => {
    selectFirstTwoCards();
    return afterCompletion();
  }, waitForAnalysis);

const trainingScore = () => {
  const score = lastDiscardScorePayload() as { readonly source: string };
  return {
    hasOppositeRoleLoss: Object.hasOwn(
      score,
      "opposite_role_expected_points_loss",
    ),
    source: score.source,
  };
};

const restoreReloadedDecision = () => {
  const firstReload = renderCurrentTrainerWithTelemetry();
  firstReload.unmount();
  renderCurrentTrainerWithTelemetry();
};

const restoreHistoryDecision = () => {
  const completed = window.location.search;
  const entry = window.history.state as unknown;
  window.history.replaceState(null, "", "/");
  renderTrainerWithInitialProps({ trackEvent });
  window.history.replaceState(entry, "", completed);
  fireEvent.popState(window);
};

describe("training telemetry", () => {
  it.each([
    { granted: true, restore: restoreReloadedDecision, source: "deeplink" },
    { granted: false, restore: restoreReloadedDecision, source: "deeplink" },
    { granted: true, restore: restoreHistoryDecision, source: "history" },
    { granted: false, restore: restoreHistoryDecision, source: "history" },
  ])(
    "restores a completed choice's training stamp (source $source, granted $granted)",
    async ({ granted, restore, source }) => {
      const board = renderTraining(granted);
      await finishTrainingDecision(async () => {
        await grantAfterCompletion(granted);
        const dealOrder = screen.getByRole("radio", { name: "DealOrder" });
        fireEvent.click(dealOrder);
        board.unmount();
        restore();
      });

      expect(window.history.state).toHaveProperty("trainingConsented", granted);
      expect(trainingScore()).toStrictEqual({
        hasOppositeRoleLoss: granted,
        source,
      });
    },
  );

  it.each([{ granted: true }, { granted: false }])(
    "requires both document and shared consent (document granted $granted)",
    async ({ granted }) => {
      renderTraining(granted);
      window.dataLayer = [];
      await changeSharedTrainingGrant(!granted);
      openAndCloseEnterCards();
      clickTrainerButton(/^Deal$/u);

      expect(eventPayloads("feature_opened")).toStrictEqual([]);
      expect(eventPayloads("hand_started")).toHaveLength(1);
      expect(eventPayloads("hand_started").at(0)).not.toHaveProperty(
        "is_installed",
      );
    },
  );

  it.each([
    {
      complete: async () => {
        await changeSharedTrainingGrant(false);
        selectFirstTwoCards();
        await changeSharedTrainingGrant(true);
      },
      when: "before",
    },
    {
      complete: () => {
        selectFirstTwoCards();
        return changeSharedTrainingGrant(false);
      },
      when: "after",
    },
  ])(
    "honors a same-origin withdrawal $when completion",
    async ({ complete }) => {
      renderTraining();
      await withHeldCribTable(complete, waitForAnalysis);

      expect(trainingScore()).toStrictEqual({
        hasOppositeRoleLoss: false,
        source: "interactive",
      });
    },
  );

  it.each([true, false])(
    "requires the grant on both same-discard completions after Back (restored %s)",
    async (restoredGrant) => {
      renderTraining();
      await withHeldCribTable(async () => {
        await changeSharedTrainingGrant(restoredGrant);
        selectFirstTwoCards();
        const selected = screen.getAllByRole("checkbox")[1]!;
        fireEvent.click(selected);
        fireEvent.click(screen.getByRole("radio", { name: "DealOrder" }));
        await changeSharedTrainingGrant(!restoredGrant);
        fireEvent.click(selected);

        expect(window.history.state).toHaveProperty(
          "trainingConsented",
          !restoredGrant,
        );

        await grantAfterCompletion(!restoredGrant);
        window.history.back();
        await waitFor(
          () => {
            expect(window.history.state).toHaveProperty(
              "trainingConsented",
              restoredGrant,
            );
          },
          { timeout: 8000 },
        );

        expect(
          screen.getByRole("radio", { checked: true, name: "Ascending" }),
        ).toBeTruthy();
      }, waitForAnalysis);

      const score = lastDiscardScorePayload();

      expect(score).toMatchObject({ analysis_index: 2, source: "interactive" });
      expect(score).not.toHaveProperty("opposite_role_expected_points_loss");
    },
  );

  it("tracks the tally, trend, Enter cards, queue and drill with categorical payloads", async () => {
    renderTraining(true, seedMistake, {
      accepted: [DECISION_QUALITY_MEASUREMENT, TRAINING_MEASUREMENT],
    });
    openAndCloseEnterCards();
    clickTrainerButton(/^Quality trend$/u);
    fireEvent.keyDown(window, { key: "Escape" });
    clickTrainerButton(/^Practice queue$/u);
    clickTrainerButton(/^Practice this$/u);
    selectFirstTwoCards();
    clickTrainerButton(/^Check discard$/u);
    await screen.findByRole(
      "columnheader",
      { name: "Kept hand and discard" },
      { timeout: 8000 },
    );

    expect(eventPayloads("feature_opened")).toStrictEqual(
      ["enter_cards", "quality_trend", "mistake_queue", "drill"].map(
        (feature) => ({ feature }),
      ),
    );
    expect(
      [
        "tally_shown",
        "trend_opened",
        "mistake_queue_opened",
        "drill_started",
      ].map(eventPayloads),
    ).toStrictEqual([
      [{ decisions: 1, skipped_hands: 0 }],
      [{ crib_role_filter: "all", decisions: 1 }],
      [{ mastered_count: 0, queue_size: 1 }],
      [{ queue_size: 1, source: "queue" }],
    ]);
    expect(eventPayloads("hand_started").at(-1)).toMatchObject({
      is_installed: false,
      source: "drill",
    });
    expect(eventPayloads("discard_scored").at(-1)).toHaveProperty(
      "opposite_role_expected_points_loss",
      expect.any(Number),
    );
    expect(eventPayloads("drill_attempt_scored")).toStrictEqual([
      {
        consecutive_successes: expect.any(Number),
        expected_points_loss: expect.any(Number),
        hand_attempt_index: 1,
        is_optimal: expect.any(Boolean),
        outcome: expect.stringMatching(/^(?:success|failure)$/u),
        practice_nonce: expect.stringMatching(/^[0-9a-f-]{36}$/u),
      },
    ]);
  });

  it("counts the timed best choices in the queue that started the drill", () => {
    renderTraining(true, () =>
      recordDiscardDecision({ ...RECORDED_OPTIMAL, decisionActiveMs: 12600 }),
    );
    clickTrainerButton(/^Practice queue$/u);
    clickTrainerButton(/^Practice this$/u);

    expect(screen.getByText("Earlier decision time: 12.6 s")).toBeTruthy();
    expect(eventPayloads("mistake_queue_opened")).toStrictEqual([
      { mastered_count: 0, queue_size: 1 },
    ]);
    expect(eventPayloads("drill_started")).toStrictEqual([
      { queue_size: 1, source: "queue" },
    ]);
  });

  it("does not count loading another drill hand as a new drill start", () => {
    const unbind = bindDrillHarness();
    const first = committedHarness();
    seedMistake(OTHER_KEY, "2C,3D");
    first.render(analysisOf(true, 0));
    first.next();
    unbind();

    expect(first.loadedHands).toHaveLength(2);
    expect(eventPayloads("feature_opened")).toStrictEqual([
      { feature: "drill" },
    ]);
    expect(eventPayloads("drill_started")).toHaveLength(1);
  });

  it.each([
    { accepted: TRAINING_MEASUREMENT, installed: { isInstalled: false } },
    { accepted: DECISION_TIME_MEASUREMENT, installed: {} },
  ])(
    "reports installation when only the training grant is present ($accepted)",
    ({ accepted, installed }) => {
      const sendEvent = jest.fn<typeof trackEvent>();
      renderTraining(true, seedMistake, { accepted: [accepted], sendEvent });

      expect(lastEventParams(sendEvent, "hand_started")).toStrictEqual({
        dealNonce: expect.any(String),
        generatedFromSeed: false,
        ...installed,
        source: "deeplink",
      });
    },
  );

  it("reports the tally only when it first becomes visible", async () => {
    renderTraining();
    const finishAnotherDecision = async () => {
      clickTrainerButton(/^Deal$/u);
      selectFirstTwoCards();
      await waitForAnalysis();
    };
    await finishAnotherDecision();

    expect(eventPayloads("tally_shown")).toStrictEqual([
      { decisions: 1, skipped_hands: 0 },
    ]);

    clickTrainerButton(/^Quality trend$/u);

    expect(eventPayloads("trend_opened")).toStrictEqual([
      { crib_role_filter: "all", decisions: 2 },
    ]);
  });

  it("joins retry scores across reloads and reports first mastery once", () => {
    const unbind = bindDrillHarness();
    withFakeTimers(() => {
      const first = committedHarness();
      first.render(analysisOf(true, 0));
      elapse(2000);
      const second = setupHarness();
      act(() => second.drill().handleStartDrill(mockItemA, "chart"));
      second.commit();
      second.render(analysisOf(true, 0));
      elapse(1000);
      drillAndScore(setupHarness(), analysisOf(true, 0));
    });
    unbind();

    const [first, second, third] = eventPayloads(
      "drill_attempt_scored",
    ) as readonly {
      readonly practice_nonce: string;
    }[];

    expect(first?.practice_nonce).toMatch(/^[0-9a-f-]{36}$/u);
    expect(second).toMatchObject({
      hand_attempt_index: 2,
      practice_nonce: first?.practice_nonce,
    });
    expect(third).toMatchObject({
      hand_attempt_index: 3,
      practice_nonce: first?.practice_nonce,
    });
    expect(eventPayloads("hand_mastered")).toStrictEqual([
      {
        attempts_to_mastery: 2,
        initial_expected_points_loss: mockItemA.previousDiscardLoss,
        practice_nonce: first?.practice_nonce,
        seconds_to_mastery: 2,
        total_wrong_loss: 0,
      },
    ]);
    expect(eventPayloads("practice_hand_requested")).toStrictEqual([
      { source: "chart" },
    ]);
  });

  it.each([{ acceptedAtCommit: false }, { acceptedAtCommit: true }])(
    "checks the grant at commit and deferred send (initial $acceptedAtCommit)",
    ({ acceptedAtCommit }) => {
      const unbind = bindDrillHarness(acceptedAtCommit);
      withFakeTimers(() => {
        const drill = committedHarness();
        const quality = analysisOf(false, 1.5);
        drill.renderPending(quality, () => exactAdmission(false));
        bindDrillHarness(!acceptedAtCommit);
        drill.render(quality);
      });
      unbind();

      expect(eventPayloads("drill_attempt_scored")).toStrictEqual([]);
    },
  );

  it("reports a within-noise choice as a successful retry", () => {
    const unbind = bindDrillHarness();
    committedHarness().render(analysisOf(false, 0.01), null, {
      basis: "sampling-noise-v1",
      eligible: false,
    });
    unbind();

    expect(eventPayloads("drill_attempt_scored")).toMatchObject([
      { consecutive_successes: 1, is_optimal: false, outcome: "success" },
    ]);
  });

  it("reports no retry the browser could not save", () => {
    const unbind = bindDrillHarness();
    const drill = committedHarness();
    const refuse = jest
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("full");
      });
    try {
      drill.render(analysisOf(true, 0));
    } finally {
      refuse.mockRestore();
      unbind();
    }

    expect(eventPayloads("drill_attempt_scored")).toStrictEqual([]);
  });

  it("uses the ordinal from its own write when storage already holds a later retry", () => {
    const unbind = bindDrillHarness();
    const drill = committedHarness();
    const write = localStorage.setItem.bind(localStorage);
    const replace = jest
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation((key, value) =>
        write(
          key,
          value
            .replace('"attempts":1', '"attempts":2')
            .replace('"consecutiveSuccesses":1', '"consecutiveSuccesses":2'),
        ),
      );
    try {
      drill.render(analysisOf(true, 0));
    } finally {
      replace.mockRestore();
      unbind();
    }

    expect(eventPayloads("drill_attempt_scored")).toMatchObject([
      { consecutive_successes: 1, hand_attempt_index: 1 },
    ]);
  });

  it.each([
    { displayMode: true, installed: true, safariStandalone: false },
    { displayMode: false, installed: false, safariStandalone: false },
    { displayMode: false, installed: true, safariStandalone: true },
  ])(
    "reads the observed installed mode (media $displayMode, Safari $safariStandalone)",
    ({ displayMode, installed, safariStandalone }) => {
      // Jsdom omits matchMedia, so define the API as an installed window exposes it.
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: jest.fn(() => ({ matches: displayMode })),
      });
      Object.defineProperty(navigator, "standalone", {
        configurable: true,
        value: safariStandalone,
      });
      const actual = (() => {
        try {
          renderTraining();
          return eventPayloads("hand_started").at(0);
        } finally {
          Reflect.deleteProperty(window, "matchMedia");
          Reflect.deleteProperty(navigator, "standalone");
        }
      })();

      expect(actual).toHaveProperty("is_installed", installed);
    },
  );
});
