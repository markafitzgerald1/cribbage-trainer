/* jscpd:ignore-start */
import {
  type AnalyticsChoice,
  DISCARD_CARDS_MEASUREMENT,
  acceptedMeasurementsKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
} from "../ui/analyticsConsent";
import {
  clickTrainerButton,
  createRoleRandomValues,
  createSequenceGenerator,
  lastDiscardScorePayload,
  renderTrainerWithInitialProps,
  selectFirstTwoCards,
  setAnalysisTables,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { clearDiscardTally } from "../ui/discardTally";
import { trackEvent } from "../ui/trackEvent";
import { waitFor } from "@testing-library/react";

jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);
/* jscpd:ignore-end */

const answerConsent = (optedIn: boolean) => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  return optedIn
    ? storeMeasurementAccepted(DISCARD_CARDS_MEASUREMENT)
    : storeAnalyticsChoice(true);
};

const start = ({ optedIn = true } = {}) => {
  answerConsent(optedIn);
  clearDiscardTally();
  window.history.replaceState(null, "", "/");
  setAnalysisTables();
  window.dataLayer = [];
  renderTrainerWithInitialProps({
    generateRandomNumber: createSequenceGenerator(
      createRoleRandomValues([0.49, 0.5]),
    ),
    trackEvent,
  });
};

const score = async () => {
  selectFirstTwoCards();
  await waitFor(() => expect(lastDiscardScorePayload()).toBeDefined(), {
    timeout: 8000,
  });
  return lastDiscardScorePayload();
};

const cardsOnScreen = () => {
  const { searchParams } = new URL(window.location.href);
  return {
    dealt_cards: searchParams.get("hand"),
    discarded_cards: searchParams.get("discard"),
  };
};

const sendCardScore = (choice: AnalyticsChoice) => {
  trackEvent(choice, "discard_scored", {
    analysisIndex: 1,
    cribRole: "Dealer",
    dealNonce: "n",
    dealtCards: "AH,2H,3H,4H,5H,6H",
    discardedCards: "AH,2H",
    expectedPointsLoss: 0,
    generatedFromSeed: false,
    handStartSource: "deal",
    isFirstAnalysis: true,
    isOptimal: true,
    schemaVersion: 1,
    source: "interactive",
  });
  return lastDiscardScorePayload();
};

describe("card telemetry", () => {
  it.each([
    { hand: "first", reach: () => Promise.resolve() },
    {
      hand: "next dealt",
      reach: async () => {
        await score();
        clickTrainerButton(/^Deal$/u);
        window.dataLayer = [];
      },
    },
  ])(
    "sends the cards on screen with the $hand hand's score",
    async ({ reach }) => {
      start();
      await reach();
      const payload = await score();

      expect(payload).toMatchObject(cardsOnScreen());
    },
  );

  it("sends no cards to a player who accepted only analytics", async () => {
    start({ optedIn: false });

    await expect(score()).resolves.not.toHaveProperty("dealt_cards");
  });

  it("withholds cards when the opt-in is withdrawn before sending", () => {
    const choice = answerConsent(true);
    localStorage.setItem(acceptedMeasurementsKey, "decisionQuality");
    window.dataLayer = [];

    const payload = sendCardScore(choice);

    expect(payload).not.toHaveProperty("dealt_cards");
    expect(payload).not.toHaveProperty("discarded_cards");
  });
});
