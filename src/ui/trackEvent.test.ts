import {
  ANALYSIS_SORT_MEASUREMENT,
  type AnalyticsChoice,
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  TRAINING_MEASUREMENT,
  acceptedMeasurementsKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import {
  type TrainerEvent,
  toGoogleAnalyticsKey,
  trackEvent,
  trainerEventNames,
} from "./trackEvent";
import { describe, expect, it, jest } from "@jest/globals";

jest.mock<typeof import("./privacyPolicyVersion")>(
  "./privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);

const consentingChoice = {
  analysisSortConsented: true,
  consented: true,
  decisionQualityConsented: true,
  decisionTimeConsented: false,
  discardSortOrderConsented: true,
  needsPolicyUpdateChoice: false,
  trainingConsented: true,
};

const analysisSortEvent = [
  "analysis_sorted",
  { analysisOrder: "ascending", analysisSort: "show", dealNonce: "n" },
] as const satisfies TrainerEvent;

const discardScore = {
  analysisIndex: 1,
  cribRole: "Dealer",
  dealNonce: "n",
  expectedPointsLoss: 1.25,
  generatedFromSeed: false,
  handStartSource: "deal",
  isFirstAnalysis: true,
  isOptimal: false,
  oppositeRoleExpectedPointsLoss: 0,
  schemaVersion: 1,
  sortOrder: "deal-order",
  source: "interactive",
} as const;

const setupDataLayer = () => {
  window.dataLayer = [];
  return window.dataLayer;
};

const sentCommand = (dataLayer: readonly unknown[]): unknown[] =>
  Array.from(dataLayer[0] as IArguments);

const sentParams = (dataLayer: readonly unknown[]) =>
  sentCommand(dataLayer)[2] as Record<string, unknown>;

const queueEvent = (
  event: TrainerEvent,
  choice = storeAnalyticsChoice(true),
) => {
  const dataLayer = setupDataLayer();
  trackEvent(choice, ...event);
  return dataLayer;
};

const sendAndCapture = (event: TrainerEvent, choice?: AnalyticsChoice) =>
  sentParams(queueEvent(event, choice));

const queuedName = (event: TrainerEvent) =>
  sentCommand(queueEvent(event)).slice(0, 2);

describe("trackEvent", () => {
  it.each([null, false])(
    "pushes nothing to the data layer when consent is %s",
    (consented) => {
      const dataLayer = setupDataLayer();

      trackEvent({ ...consentingChoice, consented }, "card_selected", {
        dealNonce: "nonce",
        discardCount: 1,
      });

      expect(dataLayer).toHaveLength(0);
    },
  );

  it("does not throw when consented before the data layer exists", () => {
    delete window.dataLayer;

    expect(() => {
      trackEvent(consentingChoice, "deal_clicked", { dealNonce: "nonce" });
    }).not.toThrow();
  });

  const FULL_PAYLOADS = [
    [
      "analysis_shown",
      {
        analysisIndex: 1,
        dealNonce: "n",
        generatedFromSeed: false,
        isFirstAnalysis: true,
        source: "interactive",
      },
    ],
    analysisSortEvent,
    ["analysis_unshown", { analysisIndex: 2, dealNonce: "n" }],
    ["card_selected", { dealNonce: "n", discardCount: 1 }],
    ["card_unselected", { dealNonce: "n", discardCount: 0 }],
    ["deal_clicked", { dealNonce: "n" }],
    ["discard_scored", discardScore],
    [
      "hand_started",
      {
        dealNonce: "n",
        generatedFromSeed: true,
        isInstalled: false,
        source: "deal",
      },
    ],
    ["play_opened", { source: "url", tryId: "t" }],
    ["play_hand_started", { seat: "dealer", tryId: "t" }],
    ["play_discarded", { seat: "dealer", tryId: "t" }],
    [
      "play_hand_completed",
      {
        botPeggingPoints: 1,
        playerPeggingPoints: 3,
        seat: "dealer",
        tryId: "t",
      },
    ],
    ["play_error", { stage: "bot_policy", tryId: "t" }],
    [
      "drill_attempt_scored",
      {
        consecutiveSuccesses: 1,
        expectedPointsLoss: 0,
        handAttemptIndex: 1,
        isOptimal: true,
        outcome: "success",
        practiceNonce: "n",
      },
    ],
    ["drill_started", { queueSize: 1, source: "queue" }],
    ["enter_cards_opened", {}],
    [
      "hand_mastered",
      {
        attemptsToMastery: 2,
        initialExpectedPointsLoss: 1,
        practiceNonce: "n",
        secondsToMastery: 0,
        totalWrongLoss: 0,
      },
    ],
    ["load_failed", { target: "tables" }],
    ["mistake_queue_opened", { masteredCount: 1, queueSize: 2 }],
    ["practice_hand_requested", { source: "chart" }],
    ["tally_shown", { decisions: 2, skippedHands: 1 }],
    ["trend_opened", { cribRoleFilter: "all", decisions: 2 }],
  ] as const satisfies readonly TrainerEvent[];

  it("preserves the earlier hand and score contracts when training is declined", () => {
    const layer = setupDataLayer();
    const choice = { ...consentingChoice, trainingConsented: false };
    trackEvent(choice, "hand_started", {
      dealNonce: "n",
      generatedFromSeed: false,
      isInstalled: false,
      source: "drill",
    });
    trackEvent(choice, "discard_scored", {
      ...discardScore,
      handStartSource: "drill",
    });
    trackEvent(choice, "enter_cards_opened", {});

    expect(
      layer.map((entry) => Array.from(entry as ArrayLike<unknown>).at(1)),
    ).toStrictEqual(["hand_started", "discard_scored"]);
    expect(sentParams(layer)).toStrictEqual({
      deal_nonce: "n",
      generated_from_seed: false,
      source: "manual",
    });
    expect(sentParams(layer.slice(1))).toMatchObject({
      expected_points_loss: 1.25,
      hand_start_source: "manual",
    });
    expect(sentParams(layer.slice(1))).not.toHaveProperty(
      "opposite_role_expected_points_loss",
    );
  });

  it.each([["load_failed", { target: "fetch failed: AH" }]])(
    "rejects unlisted values from %s",
    (...event) => {
      const choice = storeAnalyticsChoice(true);
      const layer = setupDataLayer();
      trackEvent(choice, ...(event as unknown as TrainerEvent));

      expect(layer).toHaveLength(0);
    },
  );

  const captureTrainingFailure = (choice: AnalyticsChoice) => {
    const layer = setupDataLayer();
    trackEvent(choice, "load_failed", { target: "tables" });
    clearAnalyticsChoice();
    return layer;
  };

  it.each([
    { accepted: TRAINING_MEASUREMENT, granted: true },
    { accepted: DECISION_TIME_MEASUREMENT, granted: false },
    { accepted: ANALYSIS_SORT_MEASUREMENT, granted: false },
    { accepted: DISCARD_SORT_ORDER_MEASUREMENT, granted: false },
    { accepted: PLAY_EVENTS_MEASUREMENT, granted: false },
  ])(
    "isolates the training grant from $accepted at capture and send",
    ({ accepted, granted }) => {
      clearAnalyticsChoice();
      storeAnalyticsChoice(true);
      localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");
      storePolicyUpdateChoice(false);
      const choice = storeMeasurementAccepted(accepted);
      const layer = captureTrainingFailure(choice);

      expect(choice.trainingConsented).toBe(granted);
      expect(layer).toHaveLength(Number(granted));
    },
  );

  it.each([
    { documentGrant: true, sharedGrant: DECISION_TIME_MEASUREMENT },
    { documentGrant: false, sharedGrant: TRAINING_MEASUREMENT },
  ])(
    "rejects mismatched document and shared training grants ($documentGrant)",
    ({ documentGrant, sharedGrant }) => {
      const choice = { ...consentingChoice, trainingConsented: documentGrant };
      storeAnalyticsChoice(true);
      localStorage.setItem(acceptedMeasurementsKey, sharedGrant);
      const layer = captureTrainingFailure(choice);

      expect(layer).toStrictEqual([]);
    },
  );

  // Spread rather than taken apart, because splitting the pair widens the name and the payload independently, which the event type exists to prevent.
  it("covers every event this module can send", () => {
    expect(FULL_PAYLOADS.map(([eventName]) => eventName)).toStrictEqual(
      trainerEventNames,
    );
  });

  it("queues each event under its own name", () => {
    expect(FULL_PAYLOADS.map(queuedName)).toStrictEqual(
      trainerEventNames.map((eventName) => ["event", eventName]),
    );
  });

  it("sends every parameter each event declares", () => {
    const sentCounts = FULL_PAYLOADS.map(
      (event) => Object.keys(sendAndCapture(event)).length,
    );

    expect(sentCounts).toStrictEqual(
      FULL_PAYLOADS.map((event) => Object.keys(event[1]).length),
    );
  });

  // A payload built from a widened source defeats the declared types, so the runtime keeps its own list — and it has to be exact rather than a superset, since anything it lets through reaches Google Analytics under an event that never declared it.
  it("sends an event only the parameters it declares", () => {
    const everyParam = {
      analysisIndex: 9,
      analysisOrder: "ascending",
      analysisSort: "show",
      attemptsToMastery: 2,
      botPeggingPoints: 1,
      cards: "AH,2H",
      consecutiveSuccesses: 2,
      cribRole: "Pone",
      cribRoleFilter: "all",
      cribTotal: 12,
      dealNonce: "n",
      decisions: 1,
      discardCount: 4,
      expectedPointsLoss: 0.5,
      generatedFromSeed: true,
      handAttemptIndex: 2,
      handStartSource: "manual",
      handTotal: 29,
      initialExpectedPointsLoss: 1,
      isFirstAnalysis: true,
      isInstalled: true,
      isOptimal: true,
      masteredCount: 1,
      oppositeRoleExpectedPointsLoss: 0,
      outcome: "failure",
      playerPeggingPoints: 3,
      practiceNonce: "n",
      queueSize: 3,
      schemaVersion: 1,
      seat: "dealer",
      secondsToMastery: 2,
      skippedHands: 1,
      sortOrder: "descending",
      source: "deal",
      stage: "bot_policy",
      target: "tables",
      totalWrongLoss: 0,
      tryId: "t",
      url: "?hand=AH,2H",
    };
    const sent = FULL_PAYLOADS.map((event) =>
      sendAndCapture([event[0], everyParam] as unknown as TrainerEvent),
    );

    expect(sent).toStrictEqual(
      FULL_PAYLOADS.map(([, declared]) =>
        Object.fromEntries(
          Object.keys(declared).map((key) => [
            toGoogleAnalyticsKey(key),
            everyParam[key as keyof typeof everyParam],
          ]),
        ),
      ),
    );
  });

  it("pushes a gtag event with snake_case parameter keys when consented", () => {
    const dataLayer = setupDataLayer();

    trackEvent(consentingChoice, "analysis_shown", {
      analysisIndex: 1,
      dealNonce: "nonce",
      generatedFromSeed: false,
      isFirstAnalysis: true,
      source: "interactive",
    });

    expect(Array.from(dataLayer[0] as IArguments)).toStrictEqual([
      "event",
      "analysis_shown",
      {
        analysis_index: 1,
        deal_nonce: "nonce",
        generated_from_seed: false,
        is_first_analysis: true,
        source: "interactive",
      },
    ]);
  });

  it.each([
    {
      setConsent: () =>
        localStorage.setItem(
          acceptedMeasurementsKey,
          DECISION_QUALITY_MEASUREMENT,
        ),
      state: "base only",
    },
    {
      setConsent: () =>
        localStorage.setItem(
          acceptedMeasurementsKey,
          [DECISION_QUALITY_MEASUREMENT, TRAINING_MEASUREMENT].join(","),
        ),
      state: "training only",
    },
    { setConsent: () => storeAnalyticsChoice(false), state: "withdrawn" },
  ])(
    "blocks a play event at the sender with a stale choice and $state consent",
    ({ setConsent }) => {
      const dataLayer = setupDataLayer();
      const choice = storeAnalyticsChoice(true);
      setConsent();

      FULL_PAYLOADS.filter(([name]) => name.startsWith("play_")).forEach(
        (event) => {
          trackEvent(choice, ...(event as unknown as TrainerEvent));
        },
      );

      expect(dataLayer).toHaveLength(0);
    },
  );

  it.each([
    { decisionTimeConsented: false, expected: {} },
    { decisionTimeConsented: true, expected: { decision_active_ms: 0 } },
  ])(
    "checks timing consent at send time ($decisionTimeConsented)",
    ({ decisionTimeConsented, expected }) => {
      const dataLayer = setupDataLayer();
      trackEvent(
        { ...storeAnalyticsChoice(true), decisionTimeConsented },
        "discard_scored",
        { ...discardScore, decisionActiveMs: 0 },
      );

      expect(sentParams(dataLayer)).toHaveProperty("schema_version", 1);
      expect(Object.hasOwn(sentParams(dataLayer), "decision_active_ms")).toBe(
        decisionTimeConsented,
      );
      expect(sentParams(dataLayer)).toMatchObject(expected);
    },
  );

  it("withholds the sort field when its grant is absent at send time", () => {
    const dataLayer = setupDataLayer();
    trackEvent(
      { ...storeAnalyticsChoice(true), discardSortOrderConsented: false },
      "discard_scored",
      discardScore,
    );

    expect(sentParams(dataLayer)).toHaveProperty("schema_version", 1);
    expect(sentParams(dataLayer)).not.toHaveProperty("sort_order");
  });

  it.each([
    { measurement: DISCARD_SORT_ORDER_MEASUREMENT, sentCount: 0 },
    { measurement: ANALYSIS_SORT_MEASUREMENT, sentCount: 1 },
  ])(
    "uses analysis sort consent independently at send time ($measurement)",
    ({ measurement, sentCount }) => {
      const dataLayer = setupDataLayer();
      storeAnalyticsChoice(true);
      localStorage.setItem(acceptedMeasurementsKey, measurement);
      trackEvent(readAnalyticsChoice(), ...analysisSortEvent);

      expect(dataLayer).toHaveLength(sentCount);
    },
  );
});

describe("independent training parameters", () => {
  const choiceForOnlyMeasurement = (measurement: string) => {
    storeAnalyticsChoice(true);
    localStorage.setItem(acceptedMeasurementsKey, measurement);
    return readAnalyticsChoice();
  };

  const independentTrainingGrants = [
    {
      accepted: TRAINING_MEASUREMENT,
      installed: { is_installed: true },
      source: "drill",
      trainingGranted: true,
    },
    {
      accepted: DECISION_TIME_MEASUREMENT,
      installed: {},
      source: "manual",
      trainingGranted: false,
    },
  ];

  it.each(independentTrainingGrants)(
    "filters the installed flag when only $accepted is granted",
    ({ accepted, installed, source }) => {
      const params = sendAndCapture(
        [
          "hand_started",
          {
            dealNonce: "n",
            generatedFromSeed: false,
            isInstalled: true,
            source: "drill",
          },
        ],
        choiceForOnlyMeasurement(accepted),
      );

      expect(params).toStrictEqual({
        deal_nonce: "n",
        generated_from_seed: false,
        ...installed,
        source,
      });
    },
  );

  it.each(independentTrainingGrants)(
    "filters drill attribution and opposite-role loss when only $accepted is granted",
    ({ accepted, source, trainingGranted }) => {
      const params = sendAndCapture(
        ["discard_scored", { ...discardScore, handStartSource: "drill" }],
        choiceForOnlyMeasurement(accepted),
      );

      expect(params).toHaveProperty("hand_start_source", source);
      expect(Object.hasOwn(params, "opposite_role_expected_points_loss")).toBe(
        trainingGranted,
      );
    },
  );
});
