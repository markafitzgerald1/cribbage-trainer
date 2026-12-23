/* jscpd:ignore-start */
import {
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  declinedMeasurementsKey,
  readAnalyticsChoice,
  storePolicyUpdateChoice,
} from "../ui/analyticsConsent";
import {
  clickTrainerButton,
  eventCalls,
  mathRandom,
  renderTrainerWithGenerator,
  startTelemetryCapture,
} from "./Trainer.test.common";
import { describe, expect, it } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react";
/* jscpd:ignore-end */

const POLICY_UPDATE_HEADING = "Analytics Consent Update";

// A browser that accepted the policy in force before decision-quality collection existed.
const renderWithEarlierChoice = (consent: boolean, declineUpdate = false) => {
  const trackEvent = startTelemetryCapture(null);
  localStorage.setItem(analyticsConsentKey, JSON.stringify(consent));
  if (declineUpdate) {
    storePolicyUpdateChoice(false);
  }
  const renderResult = renderTrainerWithGenerator(mathRandom, trackEvent);
  return {
    completeDiscard: () => {
      [0, 1].forEach((index) => {
        fireEvent.click(renderResult.getAllByRole("checkbox")[index]!);
      });
    },
    trackEvent,
  };
};

const scoredConsents = (trackEvent: ReturnType<typeof startTelemetryCapture>) =>
  eventCalls(trackEvent, "discard_scored").map(([choice]) => choice.consented);

const scoredConsentsAfterDiscard = ({
  completeDiscard,
  trackEvent,
}: ReturnType<typeof renderWithEarlierChoice>) => {
  completeDiscard();
  return scoredConsents(trackEvent);
};

const cardConsents = (trackEvent: ReturnType<typeof startTelemetryCapture>) =>
  eventCalls(trackEvent, "card_selected").map(([choice]) => choice.consented);

describe("analytics policy update", () => {
  it("asks again when the stored choice predates the current policy", () => {
    renderWithEarlierChoice(true);

    expect(screen.getByText(POLICY_UPDATE_HEADING)).toBeTruthy();
  });

  it("sends decision-quality events once the update is accepted", () => {
    const trainer = renderWithEarlierChoice(true);

    clickTrainerButton("Accept");

    expect(scoredConsentsAfterDiscard(trainer)).toStrictEqual([true]);
  });

  it("honors Decline on a prompt another tab has since accepted", () => {
    renderWithEarlierChoice(true);
    storePolicyUpdateChoice(true);

    clickTrainerButton("Decline");

    expect(localStorage.getItem(declinedMeasurementsKey)?.split(",")).toContain(
      DECISION_QUALITY_MEASUREMENT,
    );
  });

  it("stops scoring in a tab once another has withdrawn the measurement", () => {
    const trainer = renderWithEarlierChoice(true);
    clickTrainerButton("Accept");
    localStorage.setItem(acceptedMeasurementsKey, "");

    expect(scoredConsentsAfterDiscard(trainer)).toStrictEqual([false]);
  });

  // The events disclosed by the earlier policy keep flowing under the consent already given to it.
  it("keeps analytics running and the new measurement off when declined", () => {
    const { completeDiscard, trackEvent } = renderWithEarlierChoice(true);

    clickTrainerButton("Decline");
    completeDiscard();

    expect(localStorage.getItem(analyticsConsentKey)).toBe("true");
    expect(cardConsents(trackEvent)).toStrictEqual([true, true]);
    expect(scoredConsents(trackEvent)).toStrictEqual([false]);
  });

  // The addition lives inside analytics, which a declined browser has already refused, and an Accept here would turn analytics itself back on.
  it("asks a browser that declined analytics nothing", () => {
    renderWithEarlierChoice(false);

    expect(screen.queryByText(POLICY_UPDATE_HEADING)).toBeNull();
  });

  it("stops asking once the update has been declined", () => {
    renderWithEarlierChoice(true, true);

    expect(screen.queryByText(POLICY_UPDATE_HEADING)).toBeNull();
  });

  /*
   * "Allow analytics" restores analytics as a whole and discloses nothing
   * about a measurement refused when it was put to the user directly, so the
   * decline stands — and its own offer is left on screen to be seen rather
   * than one reopen away.
   */
  it("leaves a declined measurement declined when analytics is re-enabled", () => {
    renderWithEarlierChoice(false);
    localStorage.setItem(declinedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);

    clickTrainerButton("Analytics Settings");
    clickTrainerButton("Allow analytics");

    expect(
      screen.getByRole("button", {
        name: "Allow decision-quality measurements",
      }),
    ).toBeTruthy();
  });

  it("allows the additions in Settings without granting quality or cards", () => {
    renderWithEarlierChoice(true, true);
    clickTrainerButton("Analytics Settings");
    const label = "Allow these additions";
    clickTrainerButton(label);

    expect(readAnalyticsChoice()).toMatchObject({
      analysisSortConsented: true,
      decisionQualityConsented: false,
      decisionTimeConsented: false,
      discardCardsConsented: false,
      discardSortOrderConsented: true,
      trainingConsented: true,
    });
    expect(screen.queryByText(label)).toBeNull();
  });

  it("turns the declined measurement on again from analytics settings", () => {
    const trainer = renderWithEarlierChoice(true, true);

    clickTrainerButton("Analytics Settings");
    clickTrainerButton("Allow decision-quality measurements");

    expect(scoredConsentsAfterDiscard(trainer)).toStrictEqual([true]);
  });
});
