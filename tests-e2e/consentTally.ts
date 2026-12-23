import { type Page, expect } from "@playwright/test";
import { exactTextMatch, requireBoundingBox } from "./layoutMeasurements";
import { DISCARD_TALLY_KEY_PREFIX } from "../src/ui/discardTallyKeyPrefix";
import { analyticsConsentKey } from "../src/ui/analyticsConsent";

export const openPolicyUpdateWithTally = async (page: Page) => {
  await page.addInitScript(
    /*
     * The tally key is built in the browser, because it carries the
     * deployment's own base path and only the page knows what that is.
     */
    (stored: {
      readonly consentKey: string;
      readonly tallyPrefix: string;
      readonly tally: string;
    }) => {
      window.localStorage.setItem(stored.consentKey, "true");
      window.localStorage.setItem(
        stored.tallyPrefix + new URL(document.baseURI).pathname,
        stored.tally,
      );
    },
    {
      consentKey: analyticsConsentKey,
      tally: JSON.stringify({
        lifetime: {
          decisions: 128,
          expectedPointsLossTotal: 157.44,
          optimalDecisions: 61,
        },
        records: [],
        version: 1,
      }),
      tallyPrefix: DISCARD_TALLY_KEY_PREFIX,
    },
  );
  await page.goto("/");
};

export const expectTallyAbovePrompt = async (page: Page, expanded: boolean) => {
  const tally = page
    .getByText("Avg recorded loss", exactTextMatch)
    .locator("..");
  const banner = page
    .getByRole("heading", { name: "Analytics Consent Update" })
    .locator("..");
  if (expanded) {
    await tally.getByText("As recorded", exactTextMatch).click();
    await expect(tally.locator("details[open]")).toBeVisible();
    await tally.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
  }
  const box = await requireBoundingBox(tally);
  const prompt = await requireBoundingBox(banner);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(prompt.y);
  await Promise.all(
    ["Quality trend", "Practice queue"].map(async (name) => {
      const button = tally.getByRole("button", { ...exactTextMatch, name });
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(
        await button.evaluate((element) => {
          const halves = 2;
          const { left, top, width, height } = element.getBoundingClientRect();
          return (
            document.elementFromPoint(
              left + width / halves,
              top + height / halves,
            ) === element
          );
        }),
      ).toBe(true);
    }),
  );
};
