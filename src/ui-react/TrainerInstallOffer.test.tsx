/* jscpd:ignore-start */
import {
  ANDROID_CHROME,
  setEnvironment,
} from "./TallyWithInstallOffer.test.common";
import {
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  clickTrainerButton,
  renderTrainerWithInitialProps,
  setAnalysisTables,
} from "./Trainer.test.common";
import { describe, expect, it } from "@jest/globals";
import { clearDiscardTally } from "../ui/discardTally";
import { screen } from "@testing-library/react";
import { seedMistake } from "./usePracticeDrill.test.common";
/* jscpd:ignore-end */

const installRegion = () => screen.queryByText(/Install app/u);

describe("install offer on the trainer", () => {
  it("steps aside while a practice drill is running", () => {
    setEnvironment({ userAgent: ANDROID_CHROME });
    window.history.replaceState(null, "", "/");
    clearAnalyticsChoice();
    storeAnalyticsChoice(false);
    clearDiscardTally();
    seedMistake();
    setAnalysisTables();
    renderTrainerWithInitialProps({});
    const before = installRegion() !== null;

    clickTrainerButton(/^Practice queue$/u);
    clickTrainerButton(/^Practice this$/u);

    expect([before, installRegion() !== null]).toStrictEqual([true, false]);
  });
});
