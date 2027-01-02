import {
  type AnalyticsChoice,
  DISCARD_CARDS_MEASUREMENT,
  analyticsConsentKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
} from "./analyticsConsent";
import { type TrainerEvent, trackEvent } from "./trackEvent";
import { whileReadsFail } from "./blockedStorage.test.common";

export const discardScore = {
  analysisIndex: 1,
  cribRole: "Dealer",
  dealNonce: "n",
  expectedPointsLoss: 1.25,
  generatedFromSeed: false,
  handStartSource: "deal",
  isFirstAnalysis: true,
  isOptimal: false,
  oppositeRoleExpectedPointsLoss: 0,
  schemaVersion: 2,
  sortOrder: "deal-order",
  source: "interactive",
} as const;

export const storeFromAnotherTab = (storedConsent: string | null) => {
  if (storedConsent === null) {
    localStorage.removeItem(analyticsConsentKey);
  } else {
    localStorage.setItem(analyticsConsentKey, storedConsent);
  }
};

export const setupDataLayer = () => {
  window.dataLayer = [];
  return window.dataLayer;
};

export const sentCommand = (dataLayer: readonly unknown[]): unknown[] =>
  Array.from(dataLayer[0] as IArguments);

export const acceptEverything = () => {
  storeAnalyticsChoice(true);
  return storeMeasurementAccepted(DISCARD_CARDS_MEASUREMENT);
};

// Storage outlives a test, so an earlier card grant has to be cleared rather than assumed absent.
export const acceptWithoutCards = () => {
  clearAnalyticsChoice();
  return storeAnalyticsChoice(true);
};

export const cards = {
  discardedCards: "AH,2H",
  keptCards: "3H,4H,5H,6H",
};

export const sentParams = (dataLayer: readonly unknown[]) =>
  sentCommand(dataLayer)[2] as Record<string, unknown>;

export const queueEvent = (
  event: TrainerEvent,
  choice = acceptWithoutCards(),
) => {
  const dataLayer = setupDataLayer();
  trackEvent(choice, ...event);
  return dataLayer;
};

export const sendAndCapture = (event: TrainerEvent, choice?: AnalyticsChoice) =>
  sentParams(queueEvent(event, choice));

export const queuedName = (event: TrainerEvent) =>
  sentCommand(queueEvent(event)).slice(0, 2);

export const analysisSortEvent = [
  "analysis_sorted",
  { analysisOrder: "ascending", analysisSort: "show", dealNonce: "n" },
] as const satisfies TrainerEvent;

export const FULL_PAYLOADS = [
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
  ["discard_scored", { ...discardScore, ...cards }],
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
  ["play_count_tapped", { seat: "dealer", tryId: "t" }],
  [
    "play_hand_completed",
    {
      botPeggingPoints: 1,
      botTotalPoints: 8,
      playerPeggingPoints: 3,
      playerTotalPoints: 14,
      seat: "dealer",
      tryId: "t",
    },
  ],
  [
    "play_discard_rated",
    {
      expectedPointsLoss: 0,
      schemaVersion: 1,
      seat: "dealer",
      tableId: "a-b",
      tryId: "t",
    },
  ],
  [
    "play_pegging_rated",
    {
      peggingPointsLoss: 0,
      policyId: "c",
      schemaVersion: 1,
      seat: "dealer",
      tryId: "t",
    },
  ],
  ["play_review_opened", { seat: "dealer", tryId: "t" }],
  ["play_trainer_opened", { seat: "dealer", tryId: "t" }],
  ["play_error", { stage: "bot_policy", tryId: "t" }],
  [
    "drill_attempt_scored",
    {
      consecutiveSuccesses: 1,
      expectedPointsLoss: 0,
      handAttemptIndex: 1,
      isOptimal: true,
      practiceNonce: "n",
      retryOutcome: "success",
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
  ["load_failed", { failedData: "tables" }],
  ["mistake_queue_opened", { masteredCount: 1, queueSize: 2 }],
  ["practice_hand_requested", { source: "chart" }],
  ["tally_shown", { decisions: 2, skippedHands: 1 }],
  ["trend_opened", { cribRoleFilter: "all", decisions: 2 }],
] as const satisfies readonly TrainerEvent[];

// Each optional grant reads consent, policy version and accepted measurements.
const cardKeys = ["kept_cards", "discarded_cards"];
const optionalGroups = [
  ["sort_order"],
  ["decision_active_ms"],
  cardKeys,
  ["opposite_role_expected_points_loss"],
];
export const discardReadFailures = [
  { nth: 1, withheld: [] },
  ...optionalGroups.flatMap((keys, index) =>
    [2, 3, 4].map((offset) => ({ nth: index * 3 + offset, withheld: [keys] })),
  ),
];

export const withheldWhenReadFails = (
  nth: number,
  setUpLayer: () => unknown[],
) => {
  clearAnalyticsChoice();
  const choice = acceptEverything();
  const layer = setUpLayer();
  let remaining = nth;
  whileReadsFail(
    () => {
      remaining -= 1;
      return remaining === 0;
    },
    () =>
      trackEvent(choice, "discard_scored", {
        ...discardScore,
        ...cards,
        decisionActiveMs: 0,
      }),
  );
  // Fewer reads would let a later case pass without any fault.
  if (remaining > 0) {
    throw new Error(`Read ${nth} never happened`);
  }
  return layer.map((command) => {
    const params = Array.from(command as IArguments)[2] as object;
    return [
      ...optionalGroups.flat(),
      "expected_points_loss",
      "is_optimal",
    ].filter((key) => !Object.hasOwn(params, key));
  });
};
