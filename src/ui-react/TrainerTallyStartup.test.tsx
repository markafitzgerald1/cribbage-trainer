import {
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { clearDiscardTally, recordDiscardDecision } from "../ui/discardTally";
import { describe, expect, it } from "@jest/globals";
import {
  eventPayloads,
  mathRandom,
  setAnalysisTables,
} from "./Trainer.test.common";
import { RECORDED_OPTIMAL } from "./discardTallyNoise.test.common";
import { Trainer } from "./Trainer";
import { loadGoogleAnalytics } from "../ui/loadGoogleAnalytics";
import { render } from "@testing-library/react";
import { trackEvent } from "../ui/trackEvent";

const initializeAnalytics = (consented: boolean | null) =>
  loadGoogleAnalytics(consented, "G-TEST");

describe("analytics on a returning player's first render", () => {
  it("reports an already visible tally once after analytics initializes", () => {
    clearAnalyticsChoice();
    clearDiscardTally();
    storeAnalyticsChoice(true);
    recordDiscardDecision(RECORDED_OPTIMAL);
    setAnalysisTables();
    Reflect.deleteProperty(window, "dataLayer");

    render(
      <Trainer
        generateRandomNumber={mathRandom}
        loadGoogleAnalytics={initializeAnalytics}
        trackEvent={trackEvent}
      />,
    );

    expect(eventPayloads("hand_started")).toHaveLength(1);
    expect(eventPayloads("tally_shown")).toHaveLength(1);
  });
});
