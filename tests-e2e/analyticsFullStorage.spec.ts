import {
  GOOGLE_TAG_SELECTOR,
  blockGoogleAnalytics,
} from "./blockGoogleAnalytics";
import { type Page, expect, test } from "@playwright/test";
import {
  applyViewportSize,
  phoneLandscapeViewport,
} from "./layoutMeasurements";
import { analyticsConsentKey } from "../src/ui/analyticsConsent";

const fillStorage = (page: Page) =>
  page.evaluate(() => {
    const halves = 2;
    let size = 4_194_304;
    for (let index = 0; size >= 1; index += 1) {
      try {
        localStorage.setItem(`filler${index}`, "x".repeat(size));
      } catch {
        size = Math.floor(size / halves);
      }
    }
  });

const queuedEventNames = (page: Page) =>
  page.evaluate(() =>
    (window.dataLayer ?? [])
      .map((entry) => Array.from(entry as ArrayLike<unknown>))
      .filter(([command]) => command === "event")
      .map(([, name]) => String(name)),
  );

const button = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });

const storedConsent = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), analyticsConsentKey);

// Each engine sets its own quota, and the Jest spec only stubs a refused write.
const openUpdateWithFullStorage = async (page: Page) => {
  await blockGoogleAnalytics(page);
  await page.goto("/");
  await page.evaluate(
    (key) => localStorage.setItem(key, "true"),
    analyticsConsentKey,
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Analytics Consent Update" }),
  ).toBeVisible();
  await fillStorage(page);
};

for (const answer of ["Accept", "Decline"]) {
  test(`offers withdrawal when ${answer} meets full storage`, async ({
    page,
  }) => {
    await openUpdateWithFullStorage(page);
    await button(page, "Deal").click();
    // Shows events were flowing, so their later silence means something.
    expect(await queuedEventNames(page)).toContain("deal_clicked");

    await button(page, answer).click();
    const reloaded = page.waitForEvent("load");
    await button(page, "Disable analytics").click();
    await reloaded;

    await button(page, "Deal").click();
    expect(await storedConsent(page)).not.toBe("true");
    expect(await queuedEventNames(page)).toStrictEqual([]);
    await expect(page.locator(GOOGLE_TAG_SELECTOR)).toHaveCount(0);
  });
}

// A third choice must not be pushed off a short screen, at either font size.
for (const rootFontSize of ["16px", "28px"]) {
  test(`the failed update's choices fit phone landscape at ${rootFontSize}`, async ({
    page,
  }) => {
    await applyViewportSize(page, phoneLandscapeViewport);
    await openUpdateWithFullStorage(page);
    await page.addStyleTag({ content: `html { font-size: ${rootFontSize}; }` });
    await button(page, "Decline").click();

    await Promise.all(
      ["Accept", "Decline", "Disable analytics"].map((name) =>
        expect(button(page, name)).toBeInViewport({ ratio: 1 }),
      ),
    );
  });
}
