import {
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  storeAnalyticsChoice,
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
  consented: true,
  decisionQualityConsented: true,
  decisionTimeConsented: false,
  discardSortOrderConsented: true,
  needsPolicyUpdateChoice: false,
};

const discardScore = {
  analysisIndex: 1,
  cribRole: "Dealer",
  dealNonce: "n",
  expectedPointsLoss: 1.25,
  generatedFromSeed: false,
  handStartSource: "deal",
  isFirstAnalysis: true,
  isOptimal: false,
  schemaVersion: 1,
  sortOrder: "deal-order",
  source: "interactive",
} as const;

describe("trackEvent", () => {
  const setupDataLayer = () => {
    window.dataLayer = [];
    return window.dataLayer;
  };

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
    ["analysis_unshown", { analysisIndex: 2, dealNonce: "n" }],
    ["card_selected", { dealNonce: "n", discardCount: 1 }],
    ["card_unselected", { dealNonce: "n", discardCount: 0 }],
    ["deal_clicked", { dealNonce: "n" }],
    ["discard_scored", discardScore],
    [
      "hand_started",
      { dealNonce: "n", generatedFromSeed: true, source: "deal" },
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
  ] as const satisfies readonly TrainerEvent[];

  const sentCommand = (dataLayer: readonly unknown[]): unknown[] =>
    Array.from(dataLayer[0] as IArguments);

  const sentParams = (dataLayer: readonly unknown[]) =>
    sentCommand(dataLayer)[2] as Record<string, unknown>;

  const queueEvent = (event: TrainerEvent) => {
    const dataLayer = setupDataLayer();
    trackEvent(storeAnalyticsChoice(true), ...event);
    return dataLayer;
  };

  const sendAndCapture = (event: TrainerEvent) => sentParams(queueEvent(event));

  const queuedName = (event: TrainerEvent) =>
    sentCommand(queueEvent(event)).slice(0, 2);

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
      botPeggingPoints: 1,
      cards: "AH,2H",
      cribRole: "Pone",
      cribTotal: 12,
      dealNonce: "n",
      discardCount: 4,
      expectedPointsLoss: 0.5,
      generatedFromSeed: true,
      handStartSource: "manual",
      handTotal: 29,
      isFirstAnalysis: true,
      isOptimal: true,
      playerPeggingPoints: 3,
      schemaVersion: 1,
      seat: "dealer",
      sortOrder: "descending",
      source: "deal",
      stage: "bot_policy",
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
});
