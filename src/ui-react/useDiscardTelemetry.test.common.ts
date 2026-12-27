/* jscpd:ignore-start */
import {
  type AnalyticsChoice,
  acceptedMeasurementsKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  type HistoryHandScope,
  useDiscardTelemetry,
} from "./useDiscardTelemetry";
import type {
  TrackEvent,
  TrainerEventName,
  TrainerEventParams,
} from "../ui/trackEvent";
import { expect, jest } from "@jest/globals";
import { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import type { DiscardQuality } from "../analysis/discardQuality";
import { SortOrder } from "../ui/SortOrder";
import { parseHand } from "../game/Card";
import { renderHook } from "@testing-library/react";
import { toDealtCards } from "../game/toDealtCards";
/* jscpd:ignore-end */

export const HAND = "AH,2H,3H,4H,5H,6H";
export const OTHER_HAND = "AS,2S,3S,4S,5S,6S";

export const handWithDiscards = (hand: string, discards: string | null) =>
  toDealtCards(parseHand(hand), discards ? parseHand(discards) : null);

export interface SetupOptions {
  readonly consented?: boolean | null;
  readonly dealtCards?: readonly DealtCard[];
  readonly decisionQualityConsented?: boolean;
  readonly isSeededSession?: boolean;
  readonly wasDeepLinked?: boolean;
}

const CARDS_DECLINED = { discardCardsConsented: false };

// Telemetry asks storage as well as the document, so a test's answer has to be in both.
export const storeConsent = (
  consented: boolean | null,
  decisionQuality = consented === true,
) => {
  clearAnalyticsChoice();
  if (consented !== null) {
    storeAnalyticsChoice(consented);
  }
  if (!decisionQuality) {
    localStorage.removeItem(acceptedMeasurementsKey);
  }
};

const setupTelemetry = ({
  consented = true,
  dealtCards = handWithDiscards(HAND, null),
  // Mirrors what the trainer can actually hold: decision-quality collection is a narrowing of analytics consent, never a widening of it.
  decisionQualityConsented = consented === true,
  isSeededSession = false,
  wasDeepLinked = false,
}: SetupOptions = {}) => {
  storeConsent(consented, decisionQualityConsented);
  const trackEvent = jest.fn<TrackEvent>();
  const hook = renderHook(
    ({
      currentConsent,
      currentDecisionQuality,
    }: {
      readonly currentConsent: boolean | null;
      readonly currentDecisionQuality: boolean;
    }) =>
      useDiscardTelemetry({
        choice: {
          analysisSortConsented: false,
          consented: currentConsent,
          decisionQualityConsented: currentDecisionQuality,
          decisionTimeConsented: false,
          ...CARDS_DECLINED,
          discardSortOrderConsented: false,
          needsPolicyUpdateChoice: false,
          playEventsConsented: false,
          trainingConsented: false,
        },
        dealtCards,
        isSeededSession,
        sortOrder: SortOrder.DealOrder,
        trackEvent,
        wasDeepLinked,
      }),
    {
      initialProps: {
        currentConsent: consented,
        currentDecisionQuality: decisionQualityConsented,
      },
    },
  );
  return {
    // Accepting analytics grants what the current policy describes, so the two move together here as they do in the trainer.
    rerenderConsent: (currentConsent: boolean | null) => {
      storeConsent(currentConsent);
      hook.rerender({
        currentConsent,
        currentDecisionQuality: currentConsent === true,
      });
    },
    telemetry: hook.result.current,
    trackEvent,
  };
};

export type Scene = ReturnType<typeof setupTelemetry>;

export const expectTelemetryScene = (
  options: SetupOptions,
  run: (scene: Scene) => void,
) => {
  const scene = setupTelemetry(options);
  run(scene);
};

type TrackEventCall<Name extends TrainerEventName> = readonly [
  AnalyticsChoice,
  Name,
  TrainerEventParams<Name>,
];

function isCallOf<Name extends TrainerEventName>(
  call: readonly unknown[],
  eventName: Name,
): call is TrackEventCall<Name> {
  return call[1] === eventName;
}

export function eventParams<Name extends TrainerEventName>(
  scene: Scene,
  eventName: Name,
): readonly TrainerEventParams<Name>[] {
  return scene.trackEvent.mock.calls
    .filter((call) => isCallOf(call, eventName))
    .map(([, , params]) => params);
}

export const shownEvents = (scene: Scene) =>
  eventParams(scene, "analysis_shown");

export const scoredEvents = (scene: Scene) =>
  eventParams(scene, "discard_scored");

export const RENDERED_QUALITY: DiscardQuality = {
  expectedPointsLoss: 1.25,
  isOptimal: false,
};

export const handStartedEvents = (scene: Scene) =>
  eventParams(scene, "hand_started");

export const toggleTo = (
  scene: Scene,
  discards: string | null,
  kept = false,
) => {
  scene.telemetry.reportCardToggled(handWithDiscards(HAND, discards), kept);
};

export const renderAnalysisOnScreen = (
  scene: Scene,
  quality: DiscardQuality | null = RENDERED_QUALITY,
) => {
  scene.telemetry.reportAnalysisRendered({
    cribRole: CribRole.Dealer,
    quality,
  });
};

export const scoredParams = (
  analysisIndex: number,
  isFirstAnalysis: boolean,
  source: string,
) => ({
  ...RENDERED_QUALITY,
  analysisIndex,
  cribRole: CribRole.Dealer,
  dealNonce: expect.any(String),
  generatedFromSeed: false,
  handStartSource: "initial",
  isFirstAnalysis,
  schemaVersion: 2,
  source,
});

export const completeDiscard = (scene: Scene, discards: string) => {
  toggleTo(scene, discards);
};

export const replaceHandWith = (
  scene: Scene,
  hand: string,
  cause: "deal" | "manual",
) => {
  scene.telemetry.reportHandReplaced(handWithDiscards(hand, null), cause);
};

export type HistoryDestination = readonly [
  string,
  string | null,
  decisionQualityConsented?: boolean,
];

export const navigateHistory = (
  scene: Scene,
  [hand, discards, decisionQualityConsented = true]: HistoryDestination,
  entry: HistoryHandScope | null,
) => {
  scene.telemetry.reportHistoryNavigation(
    handWithDiscards(hand, discards),
    entry,
    {
      completionSortOrder: null,
      decisionActiveMs: null,
      decisionQualityConsented,
      decisionTimeConsented: false,
      discardSortOrderConsented: false,
      trainingConsented: false,
    },
  );
};

export const entryForCurrentHand = (scene: Scene) =>
  scene.telemetry.currentHandScope();

export const entryForAnotherHand = (
  generatedFromSeed: boolean,
): HistoryHandScope => ({
  generatedFromSeed,
  handId: "another-hand",
  isDrill: false,
});

export const shownParams = (
  analysisIndex: number,
  isFirstAnalysis: boolean,
  source: string,
) => ({
  analysisIndex,
  dealNonce: expect.any(String),
  generatedFromSeed: false,
  isFirstAnalysis,
  source,
});

export const deepLinkedOptions: SetupOptions = {
  dealtCards: handWithDiscards(HAND, "AH,2H"),
  wasDeepLinked: true,
};

export const expectLastShown = (scene: Scene, expected: object) => {
  expect(shownEvents(scene).at(-1)).toStrictEqual(expected);
};
