import {
  ANALYSIS_SORT_MEASUREMENT,
  type AnalyticsChoice,
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  DISCARD_CARDS_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  TRAINING_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import {
  FULL_PAYLOADS,
  acceptEverything,
  acceptWithoutCards,
  analysisSortEvent,
  cards,
  discardReadFailures,
  discardScore,
  queuedName,
  sendAndCapture,
  sentParams,
  setupDataLayer,
  storeFromAnotherTab,
  withheldWhenReadFails,
} from "./trackEvent.test.common";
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
  discardCardsConsented: false,
  discardSortOrderConsented: true,
  needsPolicyUpdateChoice: false,
  playEventsConsented: false,
  trainingConsented: true,
};

describe("trackEvent", () => {
  it.each([null, false])(
    "pushes nothing to the data layer when consent is %s",
    (consented) => {
      // Stored consent leaves the caller's own choice as the only thing blocking.
      storeAnalyticsChoice(true);
      const dataLayer = setupDataLayer();

      trackEvent({ ...consentingChoice, consented }, "card_selected", {
        dealNonce: "nonce",
        discardCount: 1,
      });

      expect(dataLayer).toHaveLength(0);
    },
  );

  it.each(["false", null])(
    "pushes nothing once another tab leaves %s stored",
    (storedConsent) => {
      const staleChoice = storeAnalyticsChoice(true);
      const dataLayer = setupDataLayer();
      storeFromAnotherTab(storedConsent);

      trackEvent(staleChoice, "deal_clicked", { dealNonce: "nonce" });

      expect(dataLayer).toHaveLength(0);
    },
  );

  it("does not throw when consented before the data layer exists", () => {
    storeAnalyticsChoice(true);
    delete window.dataLayer;

    expect(() => {
      trackEvent(consentingChoice, "deal_clicked", { dealNonce: "nonce" });
    }).not.toThrow();
  });

  it("withholds drill starts and scores when training is declined", () => {
    storeAnalyticsChoice(true);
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

    expect(layer).toHaveLength(0);
  });

  it.each([["load_failed", { failedData: "fetch failed: AH" }]])(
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
    trackEvent(choice, "load_failed", { failedData: "tables" });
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

  const everyOtherGrant = [
    DECISION_QUALITY_MEASUREMENT,
    ANALYSIS_SORT_MEASUREMENT,
    DISCARD_SORT_ORDER_MEASUREMENT,
    DECISION_TIME_MEASUREMENT,
    TRAINING_MEASUREMENT,
    PLAY_EVENTS_MEASUREMENT,
  ].join(",");

  it.each([
    { documentGrant: true, sharedGrant: everyOtherGrant },
    { documentGrant: false, sharedGrant: DISCARD_CARDS_MEASUREMENT },
  ])(
    "withholds cards unless document and storage both grant them ($documentGrant)",
    ({ documentGrant, sharedGrant }) => {
      const choice = {
        ...acceptEverything(),
        discardCardsConsented: documentGrant,
      };
      localStorage.setItem(acceptedMeasurementsKey, sharedGrant);
      const sent = sendAndCapture(
        ["discard_scored", { ...discardScore, ...cards }],
        choice,
      );

      expect(sent).not.toHaveProperty("kept_cards");
      expect(sent).not.toHaveProperty("discarded_cards");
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

  it.each([
    {
      choose: acceptWithoutCards,
      grant: "without",
      withheld: Object.keys(cards),
    },
    { choose: acceptEverything, grant: "with", withheld: [] as string[] },
  ])(
    "sends every parameter each event declares $grant the card grant",
    ({ choose, withheld }) => {
      const choice = choose();
      const sentCounts = FULL_PAYLOADS.map(
        (event) => Object.keys(sendAndCapture(event, choice)).length,
      );

      expect(sentCounts).toStrictEqual(
        FULL_PAYLOADS.map(
          (event) =>
            Object.keys(event[1]).filter((key) => !withheld.includes(key))
              .length,
        ),
      );
    },
  );

  // A payload built from a widened source defeats the declared types, so the runtime keeps its own list — and it has to be exact rather than a superset, since anything it lets through reaches Google Analytics under an event that never declared it.
  it("sends an event only the parameters it declares", () => {
    const everyParam = {
      analysisIndex: 9,
      analysisOrder: "ascending",
      analysisSort: "show",
      attemptsToMastery: 2,
      botPeggingPoints: 1,
      botTotalPoints: 8,
      cards: "AH,2H",
      consecutiveSuccesses: 2,
      cribRole: "Pone",
      cribRoleFilter: "all",
      cribTotal: 12,
      dealNonce: "n",
      decisions: 1,
      discardCount: 4,
      discardedCards: "AH,2H",
      expectedPointsLoss: 0.5,
      failedData: "tables",
      generatedFromSeed: true,
      handAttemptIndex: 2,
      handStartSource: "manual",
      handTotal: 29,
      initialExpectedPointsLoss: 1,
      isFirstAnalysis: true,
      isInstalled: true,
      isOptimal: true,
      keptCards: "3H,4H,5H,6H",
      masteredCount: 1,
      oppositeRoleExpectedPointsLoss: 0,
      peggingPointsLoss: 0.5,
      playerPeggingPoints: 3,
      playerTotalPoints: 14,
      policyId: "c",
      practiceNonce: "n",
      queueSize: 3,
      retryOutcome: "failure",
      schemaVersion: 2,
      seat: "dealer",
      secondsToMastery: 2,
      skippedHands: 1,
      sortOrder: "descending",
      source: "deal",
      stage: "bot_policy",
      tableId: "a-b",
      totalWrongLoss: 0,
      tryId: "t",
      url: "?hand=AH,2H",
    };
    const choice = acceptEverything();
    const sent = FULL_PAYLOADS.map((event) =>
      sendAndCapture([event[0], everyParam] as unknown as TrainerEvent, choice),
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
    storeAnalyticsChoice(true);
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
    {
      setConsent: () =>
        localStorage.setItem(
          acceptedMeasurementsKey,
          DISCARD_CARDS_MEASUREMENT,
        ),
      state: "card sharing only",
    },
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
    { decisionQualityConsented: false, sentCount: 0 },
    { decisionQualityConsented: true, sentCount: 1 },
  ])(
    "sends a play discard loss only with discard quality ($decisionQualityConsented)",
    ({ decisionQualityConsented, sentCount }) => {
      const dataLayer = setupDataLayer();
      trackEvent(
        {
          ...acceptEverything(),
          decisionQualityConsented,
          playEventsConsented: true,
        },
        ...(FULL_PAYLOADS.find(
          ([name]) => name === "play_discard_rated",
        ) as unknown as TrainerEvent),
      );

      expect(dataLayer).toHaveLength(sentCount);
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

      expect(sentParams(dataLayer)).toHaveProperty("schema_version", 2);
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

    expect(sentParams(dataLayer)).toHaveProperty("schema_version", 2);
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

describe("send-time grant isolation", () => {
  it.each([
    { documentGrant: true, sharedGrant: DECISION_QUALITY_MEASUREMENT },
    { documentGrant: false, sharedGrant: ANALYSIS_SORT_MEASUREMENT },
  ])(
    "withholds analysis sort unless document and storage both grant it ($documentGrant)",
    ({ documentGrant, sharedGrant }) => {
      const dataLayer = setupDataLayer();
      const choice = {
        ...storeAnalyticsChoice(true),
        analysisSortConsented: documentGrant,
      };
      localStorage.setItem(acceptedMeasurementsKey, sharedGrant);
      trackEvent(choice, ...analysisSortEvent);

      expect(dataLayer).toHaveLength(0);
    },
  );

  it.each(discardReadFailures)(
    "drops the event on a failed consent read or only the affected group on optional read $nth",
    ({ nth, withheld }) => {
      expect(withheldWhenReadFails(nth, setupDataLayer)).toStrictEqual(
        withheld,
      );
    },
  );

  it("checks only base consent for a deal click", () => {
    const choice = acceptWithoutCards();
    const layer = setupDataLayer();
    const read = jest.spyOn(Storage.prototype, "getItem");
    try {
      trackEvent(choice, "deal_clicked", { dealNonce: "n" });

      expect(read.mock.calls).toStrictEqual([[analyticsConsentKey]]);
    } finally {
      read.mockRestore();
    }

    expect(layer).toHaveLength(1);
  });
});

describe("independent training parameters", () => {
  const choiceForMeasurements = (...measurements: string[]) => {
    storeAnalyticsChoice(true);
    localStorage.setItem(acceptedMeasurementsKey, measurements.join(","));
    return readAnalyticsChoice();
  };

  const independentTrainingGrants = [
    {
      accepted: TRAINING_MEASUREMENT,
      installed: { is_installed: true },
      trainingGranted: true,
    },
    {
      accepted: DECISION_TIME_MEASUREMENT,
      installed: {},
      trainingGranted: false,
    },
  ];

  it.each(independentTrainingGrants)(
    "filters the installed flag when only $accepted is granted",
    ({ accepted, installed }) => {
      const params = sendAndCapture(
        [
          "hand_started",
          {
            dealNonce: "n",
            generatedFromSeed: false,
            isInstalled: true,
            source: "manual",
          },
        ],
        choiceForMeasurements(accepted),
      );

      expect(params).toStrictEqual({
        deal_nonce: "n",
        generated_from_seed: false,
        ...installed,
        source: "manual",
      });
    },
  );

  it.each(independentTrainingGrants)(
    "filters opposite-role loss with quality and $accepted granted",
    ({ accepted, trainingGranted }) => {
      const params = sendAndCapture(
        ["discard_scored", { ...discardScore, handStartSource: "manual" }],
        choiceForMeasurements(DECISION_QUALITY_MEASUREMENT, accepted),
      );

      expect(params).toHaveProperty("hand_start_source", "manual");
      expect(Object.hasOwn(params, "opposite_role_expected_points_loss")).toBe(
        trainingGranted,
      );
    },
  );
});
