import {
  analyticsConsentKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";

jest.mock<typeof import("../styles.css")>("../styles.css", () => ({}));

describe("storybook storage", () => {
  it("preserves the trainer's decline throughout setup and cleanup", async () => {
    storeAnalyticsChoice(false);
    const trainerStorage = window.localStorage;

    await import("../../.storybook/preview");

    const initialAnswer = readAnalyticsChoice().consented;
    const storyAnswer = storeAnalyticsChoice(true).consented;
    const during = trainerStorage.getItem(analyticsConsentKey);
    clearAnalyticsChoice();

    expect({
      after: trainerStorage.getItem(analyticsConsentKey),
      during,
      initialAnswer,
      storyAnswer,
    }).toStrictEqual({
      after: "false",
      during: "false",
      initialAnswer: null,
      storyAnswer: true,
    });
  });
});
