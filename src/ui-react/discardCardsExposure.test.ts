/* jscpd:ignore-start */
import {
  DISCARD_CARDS_MEASUREMENT,
  analyticsConsentKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "../ui/analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import type { HandStartSource } from "../ui/trackEvent";
import { captureExposureCards } from "./discardCardsExposure";
import { parseHand } from "../game/Card";
import { toDealtCards } from "../game/toDealtCards";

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

describe("card opt-in", () => {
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
