/* jscpd:ignore-start */
import {
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { clearDiscardTally, recordDiscardDecision } from "../ui/discardTally";
import {
  clickTrainerButton,
  createRoleRandomValues,
  createSequenceGenerator,
  renderTrainerWithInitialProps,
  setAnalysisTables,
} from "./Trainer.test.common";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { RECORDED_OPTIMAL } from "./discardTallyNoise.test.common";
import { SortOrder } from "../ui/SortOrder";
import { jest } from "@jest/globals";
import { trackEvent } from "../ui/trackEvent";
/* jscpd:ignore-end */

export const start = (
  consent: boolean | null,
  seedTally?: () => void,
  {
    initialVisibility = "visible",
    isSeededSession = false,
  }: {
    initialVisibility?: DocumentVisibilityState;
    isSeededSession?: boolean;
  } = {},
) => {
  jest.restoreAllMocks();
  window.history.replaceState(null, "", "/");
  clearAnalyticsChoice();
  clearDiscardTally();
  seedTally?.();
  if (consent !== null) {
    storeAnalyticsChoice(consent);
  }
  window.dataLayer = [];
  setAnalysisTables();
  let now = 0;
  jest.spyOn(performance, "now").mockImplementation(() => now);
  const visibility = jest.spyOn(document, "visibilityState", "get");
  visibility.mockReturnValue(initialVisibility);
  const view = renderTrainerWithInitialProps({
    generateRandomNumber: createSequenceGenerator(
      createRoleRandomValues([0.49, 0.5]),
    ),
    initialSortOrder: SortOrder.Ascending,
    isSeededSession,
    trackEvent,
  });
  return {
    setTime: (time: number) => {
      now = time;
    },
    show: (state: DocumentVisibilityState) => {
      visibility.mockReturnValue(state);
      fireEvent(document, new Event("visibilitychange"));
    },
    view,
  };
};

export const openTimedDrill = () => {
  clickTrainerButton(/^Practice queue$/u);
  clickTrainerButton(/^Practice this$/u);
};

export const toggleCard = (index: number) =>
  fireEvent.click(screen.getAllByRole("checkbox")[index]!);

export const waitForBack = (landed: () => void) => {
  window.history.back();
  return waitFor(landed, { timeout: 8000 });
};

export const recordTimedBestChoice = () => {
  recordDiscardDecision({ ...RECORDED_OPTIMAL, decisionActiveMs: 12600 });
};
