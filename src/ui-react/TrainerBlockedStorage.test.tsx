import {
  type TelemetryCapture,
  clickDeal,
  completeDiscardsAndWait,
  renderTrainerWithInitialProps,
  setAnalysisTables,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withBlockedStorage } from "../ui/blockedStorage.test.common";

describe("trainer with storage blocked", () => {
  it("deals a hand and analyzes a discard with analytics off", async () => {
    const sentConsents = await withBlockedStorage(async () => {
      window.history.replaceState(null, "", "/");
      setAnalysisTables();
      const trackEvent: TelemetryCapture = jest.fn();
      const view = renderTrainerWithInitialProps({ trackEvent });
      const user = userEvent.setup();

      await clickDeal(user);
      await completeDiscardsAndWait(view.getAllByRole, user);

      expect(screen.getByRole("table")).toBeTruthy();

      return new Set(trackEvent.mock.calls.map(([choice]) => choice.consented));
    });

    expect(sentConsents).toStrictEqual(new Set([false]));
  });
});
