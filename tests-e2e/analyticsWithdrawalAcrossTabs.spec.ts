import {
  GOOGLE_TAG_SELECTOR,
  blockGoogleAnalytics,
} from "./blockGoogleAnalytics";
import { type Page, expect, test } from "@playwright/test";

const openTrainer = async (page: Page) => {
  await blockGoogleAnalytics(page);
  await page.goto("/");
};

const queuedEventNames = (page: Page) =>
  page.evaluate(() =>
    (window.dataLayer ?? [])
      .map((entry) => Array.from(entry as ArrayLike<unknown>))
      .filter(([command]) => command === "event")
      .map(([, name]) => String(name)),
  );

const deal = (page: Page) =>
  page.getByRole("button", { exact: true, name: "Deal" }).click();

// Storage events between tabs behave differently in jsdom, so only real engines can show this.
test("drops the tag in other tabs after withdrawal", async ({
  context,
  page,
}) => {
  await openTrainer(page);
  await page.getByRole("button", { exact: true, name: "Accept" }).click();

  const settingsTab = await context.newPage();
  await openTrainer(settingsTab);
  await settingsTab
    .getByRole("button", { exact: true, name: "Analytics Settings" })
    .click();

  // Shows the first tab was sending, so its later silence means something.
  await deal(page);
  expect(await queuedEventNames(page)).toContain("deal_clicked");

  await settingsTab
    .getByRole("button", { exact: true, name: "Disable analytics" })
    .click();

  // Nothing touches the first tab here, so only its own reaction can remove the tag.
  await page.waitForFunction(() => !("dataLayer" in window));
  await deal(page);

  expect(await queuedEventNames(page)).toStrictEqual([]);
  expect(await page.locator(GOOGLE_TAG_SELECTOR).count()).toBe(0);
});
