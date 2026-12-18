/* jscpd:ignore-start */
import {
  DISCARD_CARDS_MEASUREMENT,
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
    // The second deal draws different cards, so a payload reused from the first cannot pass for it.
    generateRandomNumber: createSequenceGenerator([
      ...createRoleRandomValues([0.49]),
      ...Array.from({ length: 6 }, () => 0.9),
      0.5,
    ]),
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
  const discarded = searchParams.get("discard")?.split(",") ?? [];
  return {
    discarded_cards: searchParams.get("discard"),
    kept_cards: searchParams
      .get("hand")
      ?.split(",")
      .filter((card) => !discarded.includes(card))
      .join(","),
  };
};

describe("card telemetry", () => {
  it.each([
    { hand: "first", reach: () => Promise.resolve({}) },
    {
      hand: "next dealt",
      reach: async () => {
        const first = await score();
        clickTrainerButton(/^Deal$/u);
        window.dataLayer = [];
        return first as object;
      },
    },
  ])(
    "sends the cards on screen with the $hand hand's score",
    async ({ reach }) => {
      start();
      const earlier: Partial<ReturnType<typeof cardsOnScreen>> = await reach();
      const payload = await score();

      expect(payload).toMatchObject(cardsOnScreen());
      expect(cardsOnScreen().kept_cards).not.toBe(earlier.kept_cards);
      expect(cardsOnScreen().discarded_cards).not.toBe(earlier.discarded_cards);
    },
  );

  it("sends no cards to a player who accepted only analytics", async () => {
    start({ optedIn: false });

    const payload = await score();

    expect(payload).not.toHaveProperty("kept_cards");
    expect(payload).not.toHaveProperty("discarded_cards");
  });
});
