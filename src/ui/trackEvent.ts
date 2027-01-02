import type {
  AnalysisOrder,
  analysisSortUrlValue,
  sortUrlValue,
} from "./urlAnalysisState";
import {
  type AnalyticsChoice,
  hasCurrentAnalysisSortConsent,
  hasCurrentDecisionTimeConsent,
  hasCurrentDiscardCardsConsent,
  hasCurrentDiscardSortOrderConsent,
  hasCurrentTrainingConsent,
  hasStoredAnalyticsConsent,
  isQualityGranted,
  readPlayEventsConsent,
} from "./analyticsConsent";
import type { CribRole } from "../game/expectedCribPoints";
import type { CribRoleFilter } from "./discardQualityTrend";
import type { DiscardQuality } from "../analysis/discardQuality";
import type { PracticeAttemptDetail } from "./practiceAttemptLog";
import { gtag } from "./gtag";

export type AnalysisSource = "deeplink" | "history" | "interactive";

export type HandStartSource =
  "deal" | "deeplink" | "drill" | "history" | "initial" | "manual";

interface PlayTryParams {
  readonly tryId: string;
}

interface PlaySeatParams extends PlayTryParams {
  readonly seat: "dealer" | "pone";
}

const loadTargets = ["tables", "uncertainty", "opening_plays"] as const;
export type LoadTarget = (typeof loadTargets)[number];
export type DrillSource = "chart" | "queue";

interface TrainingParams extends DiscardQuality {
  readonly attemptsToMastery: number;
  readonly consecutiveSuccesses: number;
  readonly cribRoleFilter: CribRoleFilter;
  readonly decisions: number;
  readonly handAttemptIndex: number;
  readonly initialExpectedPointsLoss: number;
  readonly masteredCount: number;
  readonly retryOutcome: PracticeAttemptDetail["outcome"];
  readonly practiceNonce: string;
  readonly queueSize: number;
  readonly secondsToMastery?: number;
  readonly skippedHands: number;
  readonly source: DrillSource;
  readonly failedData: LoadTarget;
  readonly totalWrongLoss: number;
}
type TrainingEventParams = {
  [Entry in (typeof trainingParamKeys)[number] as Entry[0]]: Pick<
    TrainingParams,
    Entry[1][number]
  >;
};

// Payloads stay card-free, including when a control also updates URL state, apart from the two discard_scored card fields behind their own opt-in.
interface TrainerEventParamsByName extends TrainingEventParams {
  readonly analysis_shown: {
    readonly analysisIndex: number;
    readonly dealNonce: string;
    // Low-cardinality provenance, never the seed itself or anything derived from it.
    readonly generatedFromSeed: boolean;
    readonly isFirstAnalysis: boolean;
    readonly source: AnalysisSource;
  };
  readonly analysis_sorted: {
    readonly analysisOrder: AnalysisOrder;
    readonly analysisSort: ReturnType<typeof analysisSortUrlValue>;
    readonly dealNonce: string;
  };
  readonly analysis_unshown: {
    readonly analysisIndex: number;
    readonly dealNonce: string;
  };
  readonly card_selected: DiscardCountParams;
  readonly card_unselected: DiscardCountParams;
  readonly deal_clicked: { readonly dealNonce: string };
  // The quality fields come from the shared derivation rather than being restated here, so the wire contract cannot drift from what the trainer measured.
  readonly discard_scored: DiscardQuality & {
    readonly analysisIndex: number;
    readonly decisionActiveMs?: number;
    readonly cribRole: CribRole;
    readonly dealNonce: string;
    readonly discardedCards?: string;
    readonly generatedFromSeed: boolean;
    // Where the hand itself came from, which `source` does not say: a typed-in hand reaches its first discard as an ordinary interactive one, and only this separates practice from population play.
    readonly handStartSource: HandStartSource;
    readonly isFirstAnalysis: boolean;
    readonly keptCards?: string;
    // Explicit, so an export stays interpretable once these parameters change.
    readonly oppositeRoleExpectedPointsLoss?: number;
    readonly schemaVersion: number;
    readonly sortOrder?: ReturnType<typeof sortUrlValue>;
    readonly source: AnalysisSource;
  };
  readonly hand_started: {
    readonly dealNonce: string;
    readonly generatedFromSeed: boolean;
    readonly isInstalled?: boolean;
    readonly source: HandStartSource;
  };
  readonly play_opened: PlayTryParams & {
    readonly source: "button" | "url";
  };
  readonly play_hand_started: PlaySeatParams;
  readonly play_discarded: PlaySeatParams;
  readonly play_count_tapped: PlaySeatParams;
  readonly play_hand_completed: PlaySeatParams & {
    readonly playerPeggingPoints: number;
    readonly botPeggingPoints: number;
    // Pegging, heels, hand and, for the dealer, crib.
    readonly playerTotalPoints: number;
    readonly botTotalPoints: number;
  };
  // Sent once worked out, which for pegging can be after the next deal.
  readonly play_discard_rated: PlaySeatParams & {
    readonly expectedPointsLoss: number;
    readonly schemaVersion: number;
    readonly tableId: string;
  };
  readonly play_pegging_rated: PlaySeatParams & {
    readonly peggingPointsLoss: number;
    readonly policyId: string;
    readonly schemaVersion: number;
  };
  readonly play_review_opened: PlaySeatParams;
  readonly play_trainer_opened: PlaySeatParams;
  readonly play_error: PlayTryParams & {
    readonly stage: "deal" | "bot_policy";
  };
}

interface DiscardCountParams {
  readonly dealNonce: string;
  readonly discardCount: number;
}

export type TrainerEventName = keyof TrainerEventParamsByName;

export type CardToggleEventName = "card_selected" | "card_unselected";

// Raised whenever the decision-quality payload's meaning changes, never for an unrelated event.
export const DISCARD_SCORED_SCHEMA_VERSION = 2;

export const PLAY_RATING_SCHEMA_VERSION = 1;

type TrainerEventParamKey = {
  [Name in TrainerEventName]: keyof TrainerEventParamsByName[Name];
}[TrainerEventName];

// Banned rather than absent, because a larger payload structurally satisfies a smaller one: analysis_shown would pass as deal_clicked, surplus fields and all.
type WithoutOtherParams<Params> = Params & {
  readonly [Key in Exclude<TrainerEventParamKey, keyof Params>]?: never;
};

export type TrainerEventParams<
  Name extends TrainerEventName = TrainerEventName,
> = WithoutOtherParams<TrainerEventParamsByName[Name]>;

// A tuple rather than a generic pair, which infers the name as the whole union once a caller holds a widened one, losing the link to the payload.
export type TrainerEvent = {
  [Name in TrainerEventName]: readonly [Name, TrainerEventParams<Name>];
}[TrainerEventName];

export type PlayEvent = Extract<
  TrainerEvent,
  readonly [`play_${string}`, unknown]
>;

export type TrackEvent = (
  choice: AnalyticsChoice,
  ...event: TrainerEvent
) => void;

// The types above cannot survive a payload built by spreading, Object.assign, or a cast, and Object.entries would forward whatever such a payload carried, so the send path filters against this list too.
// Entries rather than an object keyed by event name, whose snake_case keys would each need a camelcase exemption.
type EventParamKeyEntry = {
  [Name in TrainerEventName]: readonly [
    Name,
    readonly (keyof TrainerEventParamsByName[Name])[],
  ];
}[TrainerEventName];

const trainingParamKeys = [
  [
    "drill_attempt_scored",
    [
      "consecutiveSuccesses",
      "expectedPointsLoss",
      "handAttemptIndex",
      "isOptimal",
      "retryOutcome",
      "practiceNonce",
    ],
  ],
  ["drill_started", ["queueSize", "source"]],
  ["enter_cards_opened", []],
  [
    "hand_mastered",
    [
      "attemptsToMastery",
      "initialExpectedPointsLoss",
      "practiceNonce",
      "secondsToMastery",
      "totalWrongLoss",
    ],
  ],
  ["load_failed", ["failedData"]],
  ["mistake_queue_opened", ["masteredCount", "queueSize"]],
  ["practice_hand_requested", ["source"]],
  ["tally_shown", ["decisions", "skippedHands"]],
  ["trend_opened", ["cribRoleFilter", "decisions"]],
] as const;

const eventParamKeys = [
  [
    "analysis_shown",
    [
      "analysisIndex",
      "dealNonce",
      "generatedFromSeed",
      "isFirstAnalysis",
      "source",
    ],
  ],
  ["analysis_sorted", ["analysisOrder", "analysisSort", "dealNonce"]],
  ["analysis_unshown", ["analysisIndex", "dealNonce"]],
  ["card_selected", ["dealNonce", "discardCount"]],
  ["card_unselected", ["dealNonce", "discardCount"]],
  ["deal_clicked", ["dealNonce"]],
  [
    "discard_scored",
    [
      "analysisIndex",
      "cribRole",
      "dealNonce",
      "decisionActiveMs",
      "discardedCards",
      "expectedPointsLoss",
      "generatedFromSeed",
      "handStartSource",
      "isFirstAnalysis",
      "isOptimal",
      "keptCards",
      "oppositeRoleExpectedPointsLoss",
      "schemaVersion",
      "sortOrder",
      "source",
    ],
  ],
  ["hand_started", ["dealNonce", "generatedFromSeed", "isInstalled", "source"]],
  ["play_opened", ["source", "tryId"]],
  ["play_hand_started", ["seat", "tryId"]],
  ["play_discarded", ["seat", "tryId"]],
  ["play_count_tapped", ["seat", "tryId"]],
  [
    "play_hand_completed",
    [
      "botPeggingPoints",
      "botTotalPoints",
      "playerPeggingPoints",
      "playerTotalPoints",
      "seat",
      "tryId",
    ],
  ],
  [
    "play_discard_rated",
    ["expectedPointsLoss", "schemaVersion", "seat", "tableId", "tryId"],
  ],
  [
    "play_pegging_rated",
    ["peggingPointsLoss", "policyId", "schemaVersion", "seat", "tryId"],
  ],
  ["play_review_opened", ["seat", "tryId"]],
  ["play_trainer_opened", ["seat", "tryId"]],
  ["play_error", ["stage", "tryId"]],
  ...trainingParamKeys,
] as const satisfies readonly EventParamKeyEntry[];

type GatedParamEntry = {
  [Name in TrainerEventName]: readonly [
    Name,
    keyof TrainerEventParamsByName[Name],
    (choice: AnalyticsChoice) => boolean,
  ];
}[TrainerEventName];

const gatedParams = [
  ["discard_scored", "sortOrder", hasCurrentDiscardSortOrderConsent],
  ["discard_scored", "decisionActiveMs", hasCurrentDecisionTimeConsent],
  ["discard_scored", "keptCards", hasCurrentDiscardCardsConsent],
  ["discard_scored", "discardedCards", hasCurrentDiscardCardsConsent],
  [
    "discard_scored",
    "oppositeRoleExpectedPointsLoss",
    hasCurrentTrainingConsent,
  ],
  ["hand_started", "isInstalled", hasCurrentTrainingConsent],
  ["drill_attempt_scored", "expectedPointsLoss", isQualityGranted],
  ["drill_attempt_scored", "isOptimal", isQualityGranted],
  ["hand_mastered", "initialExpectedPointsLoss", isQualityGranted],
  ["hand_mastered", "totalWrongLoss", isQualityGranted],
] as const satisfies readonly GatedParamEntry[];

const gatedEvents = [
  ["analysis_sorted", hasCurrentAnalysisSortConsent],
  ["play_discard_rated", isQualityGranted],
] as const satisfies readonly (readonly [
  TrainerEventName,
  (choice: AnalyticsChoice) => boolean,
])[];

// An unlisted event would send nothing at all, so its absence fails the build here instead, exported only because a local type nothing reads is itself an error.
type AssertNever<Name extends never> = Name;
export type EveryEventIsListed = AssertNever<
  Exclude<TrainerEventName, (typeof eventParamKeys)[number][0]>
>;

// Exported so a spec can prove its own event coverage against this list rather than a second one.
export const trainerEventNames: readonly TrainerEventName[] =
  eventParamKeys.map(([name]) => name);

// Filtered rather than looked up, since a lookup needs a fallback branch that can never run.
const allowedParamKeys = (eventName: TrainerEventName): readonly string[] =>
  eventParamKeys
    .filter(([name]) => name === eventName)
    .flatMap(([, keys]) => keys as readonly string[]);

// Exported so a spec can state expected payloads without restating this conversion.
export const toGoogleAnalyticsKey = (key: string) =>
  key.replace(/[A-Z]/gu, (upper) => `_${upper.toLowerCase()}`);

// A caller can hold a stale choice, so stored consent is read again here, as is the grant for play events.
export const trackEvent: TrackEvent = (choice, ...event) => {
  if (choice.consented !== true || !hasStoredAnalyticsConsent()) {
    return;
  }
  // Taken apart here rather than named as parameters, which widens the pair back into independent types.
  const [eventName, params] = event;
  const isDrill =
    (eventName === "hand_started" && params.source === "drill") ||
    (eventName === "discard_scored" && params.handStartSource === "drill");
  if (
    (eventName.startsWith("play_") && !readPlayEventsConsent()) ||
    ((isDrill || trainingParamKeys.some(([name]) => name === eventName)) &&
      !hasCurrentTrainingConsent(choice)) ||
    (eventName === "load_failed" && !loadTargets.includes(params.failedData)) ||
    gatedEvents.some(
      ([name, permitted]) => name === eventName && !permitted(choice),
    )
  ) {
    return;
  }
  const allowedKeys = allowedParamKeys(eventName);
  const forEvent = gatedParams.filter(([name]) => name === eventName);
  // Asked once per rule, so a passing storage fault cannot send half of what one rule covers.
  const refused = new Set(
    [...new Set(forEvent.map(([, , permitted]) => permitted))].filter(
      (permitted) => !permitted(choice),
    ),
  );
  const withheldKeys = forEvent
    .filter(([, , permitted]) => refused.has(permitted))
    .map(([, key]): string => key);
  gtag(
    "event",
    eventName,
    Object.fromEntries(
      Object.entries(params)
        .filter(
          ([key]) => allowedKeys.includes(key) && !withheldKeys.includes(key),
        )
        .map(([key, value]) => [toGoogleAnalyticsKey(key), value]),
    ),
  );
};
