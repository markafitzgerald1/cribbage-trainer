/* jscpd:ignore-start */
import {
  DISCARD_CARDS_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "../ui/analyticsConsent";
import { HAND, handWithDiscards } from "./useDiscardTelemetry.test.common";
import type { HandStartSource, TrackEvent } from "../ui/trackEvent";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import { CribRole } from "../game/expectedCribPoints";
import { SortOrder } from "../ui/SortOrder";
import { captureExposureCards } from "./discardCardsExposure";
import { parseHand } from "../game/Card";
import { toDealtCards } from "../game/toDealtCards";
import { useDiscardTelemetry } from "./useDiscardTelemetry";

jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);
/* jscpd:ignore-end */

const optIn = () => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  return storeMeasurementAccepted(DISCARD_CARDS_MEASUREMENT);
};

const capture = (
  handStartSource: HandStartSource,
  { choose = optIn, generatedFromSeed = false, isFirstAnalysis = true } = {},
) =>
  captureExposureCards(
    choose(),
    {
      generatedFromSeed,
      handStartSource,
      pendingCards: toDealtCards(
        parseHand("AH,2H,3H,4H,5H,6H"),
        parseHand("2H,6H"),
      ),
    },
    isFirstAnalysis,
  );

const cardsSentWhenOptingIn = (beforeTheChoice: boolean) => {
  clearAnalyticsChoice();
  const analyticsOnly = storeAnalyticsChoice(true);
  const trackEvent = jest.fn<TrackEvent>();
  const { rerender, result } = renderHook(
    (choice) =>
      useDiscardTelemetry({
        choice,
        dealtCards: handWithDiscards(HAND, null),
        isSeededSession: false,
        sortOrder: SortOrder.DealOrder,
        trackEvent,
        wasDeepLinked: false,
      }),
    { initialProps: beforeTheChoice ? optIn() : analyticsOnly },
  );
  act(() => {
    result.current.reportCardToggled(handWithDiscards(HAND, "AH,2H"), false);
  });
  rerender(optIn());
  act(() => {
    result.current.reportAnalysisRendered({
      cribRole: CribRole.Dealer,
      quality: { expectedPointsLoss: 0, isOptimal: true },
    });
  });
  const score = trackEvent.mock.calls.find(
    ([, name]) => name === "discard_scored",
  );
  return Object.hasOwn(score![2], "dealtCards");
};

describe("card opt-in", () => {
  it.each([true, false])(
    "sends cards only if opted in before the choice (%s)",
    (beforeTheChoice) => {
      expect(cardsSentWhenOptingIn(beforeTheChoice)).toBe(beforeTheChoice);
    },
  );

  const olderBuildAnswered = () =>
    localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");

  it.each([
    {
      name: "an older build turned off",
      stale: () => localStorage.setItem(analyticsConsentKey, "false"),
      then: () => storeAnalyticsChoice(true),
    },
    {
      name: "lost its answer",
      stale: () => localStorage.removeItem(analyticsConsentKey),
      then: () => storeAnalyticsChoice(true),
    },
    {
      name: "an older build answered last",
      stale: olderBuildAnswered,
      then: readAnalyticsChoice,
    },
    {
      name: "has no recorded policy answer",
      stale: () => localStorage.removeItem(answeredPolicyVersionKey),
      then: readAnalyticsChoice,
    },
    {
      name: "accepts analytics after an older build restarted it",
      stale: olderBuildAnswered,
      then: () => storeAnalyticsChoice(true),
    },
    {
      name: "accepts analytics with no recorded policy answer",
      stale: () => localStorage.removeItem(answeredPolicyVersionKey),
      then: () => storeAnalyticsChoice(true),
    },
    {
      name: "accepts the update after an older build",
      stale: olderBuildAnswered,
      then: () => storePolicyUpdateChoice(true),
    },
    {
      name: "declines the update after an older build",
      stale: olderBuildAnswered,
      then: () => storePolicyUpdateChoice(false),
    },
    {
      kept: true,
      name: "is accepted again",
      stale: () => null,
      then: () => storeAnalyticsChoice(true),
    },
    {
      kept: true,
      name: "answers an already current policy",
      stale: () => null,
      then: () => storePolicyUpdateChoice(false),
    },
  ])(
    "keeps a stored opt-in only if still answered when analytics $name",
    ({ kept = false, stale, then }) => {
      optIn();
      stale();

      expect(then().discardCardsConsented).toBe(kept);
    },
  );

  it("removes only the card grant when analytics is turned off", () => {
    optIn();
    const granted = localStorage.getItem(acceptedMeasurementsKey)!.split(",");
    storeAnalyticsChoice(false);

    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(
      granted.filter((name) => name !== DISCARD_CARDS_MEASUREMENT).join(","),
    );
    expect(granted).toContain(DISCARD_CARDS_MEASUREMENT);
  });

  it.each([
    {
      name: "is turned off after opting in",
      turnOff: () => {
        optIn();
        storeAnalyticsChoice(false);
      },
    },
  ])("needs a new opt-in when analytics $name", ({ turnOff }) => {
    turnOff();

    expect(storeAnalyticsChoice(true)).toMatchObject({
      decisionQualityConsented: true,
      discardCardsConsented: false,
    });
  });

  it.each(["initial", "deal"] as const)(
    "captures the dealt and discarded cards of a random %s hand",
    (handStartSource) => {
      expect(capture(handStartSource)).toStrictEqual({
        dealtCards: "AH,2H,3H,4H,5H,6H",
        discardedCards: "2H,6H",
      });
    },
  );

  it.each(["deeplink", "drill", "history", "manual"] as const)(
    "captures nothing from a %s hand",
    (handStartSource) => {
      expect(capture(handStartSource)).toBeNull();
    },
  );

  it.each([{ generatedFromSeed: true }, { isFirstAnalysis: false }])(
    "captures nothing when %o",
    (exclusion) => {
      expect(capture("deal", exclusion)).toBeNull();
    },
  );

  it.each([
    { name: "off", prepare: () => storeAnalyticsChoice(false) },
    { name: "unanswered", prepare: () => null },
  ])("records no opt-in while analytics is $name", ({ prepare }) => {
    clearAnalyticsChoice();
    prepare();
    storeMeasurementAccepted(DISCARD_CARDS_MEASUREMENT);

    expect(String(localStorage.getItem(acceptedMeasurementsKey))).not.toContain(
      DISCARD_CARDS_MEASUREMENT,
    );
  });

  it("captures nothing when the exposure opens without the opt-in", () => {
    const withoutCards = () => {
      clearAnalyticsChoice();
      return storeAnalyticsChoice(true);
    };

    expect(capture("deal", { choose: withoutCards })).toBeNull();
  });

  it.each([
    { answer: () => storeAnalyticsChoice(true), name: "accepting analytics" },
    {
      answer: () => {
        localStorage.setItem(analyticsConsentKey, "true");
        return storePolicyUpdateChoice(true);
      },
      name: "accepting a policy update",
    },
  ])("is not granted by $name", ({ answer }) => {
    clearAnalyticsChoice();

    expect(answer()).toMatchObject({
      decisionQualityConsented: true,
      discardCardsConsented: false,
    });
  });
});
