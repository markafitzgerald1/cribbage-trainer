/* jscpd:ignore-start */
import {
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  acceptedMeasurementsKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { clearDiscardTally, readTallyForDisplay } from "../ui/discardTally";
import {
  clickTrainerButton,
  createRoleRandomValues,
  createSequenceGenerator,
  lastDiscardScorePayload,
  renderTrainerWithInitialProps,
  selectFirstTwoCards,
  setAnalysisTables,
  writeInSameOriginFrame,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { ANALYTICS_RELEASE_DATE } from "../ui/analyticsRelease";
import { screen } from "@testing-library/react";
import { trackEvent } from "../ui/trackEvent";

jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);
/* jscpd:ignore-end */

const answerEverything = () => {
  storeAnalyticsChoice(true);
};

const answerNothing = () => null;

const answerOnlyThePriorPolicy = () => {
  storeAnalyticsChoice(true);
  localStorage.setItem(acceptedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
  localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");
};

const startAnswered = (answer: () => void) => {
  jest.restoreAllMocks();
  clearDiscardTally();
  clearAnalyticsChoice();
  answer();
  window.history.replaceState(null, "", "/");
  window.dataLayer = [];
  const clock = jest.spyOn(performance, "now").mockReturnValue(0);
  setAnalysisTables();
  const dealRolls = createRoleRandomValues([0.49, 0.5]);
  const view = renderTrainerWithInitialProps({
    generateRandomNumber: createSequenceGenerator(dealRolls),
    trackEvent,
  });
  return { clock, view };
};

const chooseAndScore = async () => {
  selectFirstTwoCards();
  await screen.findByRole("table", {}, { timeout: 8000 });
  return {
    ...(lastDiscardScorePayload() as Record<string, unknown>),
    deal_nonce: null,
  } as Record<string, unknown>;
};

const accept = () => clickTrainerButton(/^Accept$/u);
const deal = () => clickTrainerButton(/^Deal$/u);

describe("decision time when the grant arrives mid-hand", () => {
  it.each([
    { answer: answerNothing, banner: "first-run" },
    { answer: answerOnlyThePriorPolicy, banner: "policy-update" },
  ])(
    "sends no time for a hand open when the $banner banner is accepted",
    async ({ answer }) => {
      const control = startAnswered(answerEverything);
      const { decision_active_ms: timing, ...grantedFirst } =
        await chooseAndScore();
      control.view.unmount();
      const board = startAnswered(answer);
      board.clock.mockReturnValue(4000);
      accept();

      await expect(chooseAndScore()).resolves.toStrictEqual(grantedFirst);
      expect(timing).toBe(0);
      expect(window.history.state).toHaveProperty(
        "decisionTimeConsented",
        false,
      );
      expect(readTallyForDisplay().records[0]).toHaveProperty(
        "decisionActiveMs",
        4000,
      );
    },
  );

  it.each([
    { answer: answerNothing, banner: "first-run", elapsed: 0 },
    {
      answer: answerOnlyThePriorPolicy,
      banner: "policy-update",
      elapsed: 2300,
    },
  ])(
    "scores without the $elapsed ms for a hand dealt before the $banner grant",
    async ({ answer, elapsed }) => {
      const board = startAnswered(answer);
      deal();
      board.clock.mockReturnValue(elapsed);
      accept();
      const score = await chooseAndScore();

      expect(score).toHaveProperty("is_first_analysis", true);
      expect(score).not.toHaveProperty("decision_active_ms");
    },
  );

  it.each([0, 1500])(
    "sends %d ms for a hand dealt after a mid-hand grant",
    async (elapsed) => {
      const board = startAnswered(answerNothing);
      board.clock.mockReturnValue(4000);
      accept();
      deal();
      board.clock.mockReturnValue(4000 + elapsed);

      await expect(chooseAndScore()).resolves.toHaveProperty(
        "decision_active_ms",
        elapsed,
      );
    },
  );

  it("sends the time for a hand dealt after another tab granted it", async () => {
    const board = startAnswered(answerOnlyThePriorPolicy);
    await writeInSameOriginFrame(
      acceptedMeasurementsKey,
      [DECISION_QUALITY_MEASUREMENT, DECISION_TIME_MEASUREMENT].join(","),
    );
    await writeInSameOriginFrame(
      answeredPolicyVersionKey,
      ANALYTICS_RELEASE_DATE,
    );
    deal();
    board.clock.mockReturnValue(2500);
    accept();

    await expect(chooseAndScore()).resolves.toHaveProperty(
      "decision_active_ms",
      2500,
    );
  });
});
