import "@testing-library/jest-dom";
import {
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  TRAINING_MEASUREMENT,
  acceptedMeasurementsKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { clearDiscardTally, recordDiscardDecision } from "../ui/discardTally";
import {
  clickTrainerButton,
  eventPayloads,
  lastEventParams,
  renderTrainerWithInitialProps,
  selectFirstTwoCards,
  setAnalysisTables,
  writeInSameOriginFrame,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react";
import { CribRole } from "../game/expectedCribPoints";
import { SortOrder } from "../ui/SortOrder";
import { parseHand } from "../game/Card";
import { seedMistake } from "./usePracticeDrill.test.common";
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

const seedTimedOptimal = () =>
  recordDiscardDecision({
    at: Date.now(),
    cribRole: CribRole.Dealer,
    decisionActiveMs: 2500,
    discardKey: "5H,6H",
    expectedPointsLoss: 0,
    handKey: "AH,2H,3H,4H,5H,6H|Dealer",
    isOptimal: true,
    isPractice: false,
  });

const changeSharedTrainingGrant = (granted: boolean) =>
  writeInSameOriginFrame(
    acceptedMeasurementsKey,
    granted
      ? [DECISION_QUALITY_MEASUREMENT, TRAINING_MEASUREMENT].join(",")
      : DECISION_QUALITY_MEASUREMENT,
  );

const waitForAnalysis = () => screen.findByRole("table", {}, { timeout: 8000 });

const openAndCloseEnterCards = () => {
  clickTrainerButton(/^Enter cards$/u);
  fireEvent.keyDown(window, { key: "Escape" });
};

describe("training telemetry", () => {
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

  it("tracks the tally, trend, Enter cards and queue with categorical payloads", () => {
    renderTraining();
    openAndCloseEnterCards();
    clickTrainerButton(/^Quality trend$/u);
    fireEvent.keyDown(window, { key: "Escape" });
    clickTrainerButton(/^Practice queue$/u);

    expect(eventPayloads("feature_opened")).toStrictEqual(
      ["enter_cards", "quality_trend", "mistake_queue"].map((feature) => ({
        feature,
      })),
    );
    expect(
      ["tally_shown", "trend_opened", "mistake_queue_opened"].map(
        eventPayloads,
      ),
    ).toStrictEqual([
      [{ decisions: 1, skipped_hands: 0 }],
      [{ crib_role_filter: "all", decisions: 1 }],
      [{ mastered_count: 0, queue_size: 1 }],
    ]);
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

  it("sizes the queue to what the dialog lists when nothing was a mistake", () => {
    renderTraining(true, seedTimedOptimal);
    clickTrainerButton(/^Practice queue$/u);

    expect(eventPayloads("mistake_queue_opened")).toStrictEqual([
      { mastered_count: 0, queue_size: 1 },
    ]);
  });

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
