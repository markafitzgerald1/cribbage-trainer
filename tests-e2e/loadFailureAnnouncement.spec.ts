import { expect, test } from "@playwright/test";
import { blockGoogleAnalytics } from "./blockGoogleAnalytics";

const CRIB_TABLE_FILE = /expectedCribPointsTable-[\w-]+\.js$/u;
const FAILED = "The analysis failed to load. Retry is available.";

test("a failed analysis load is alerted, and Retry keeps focus and says why", async ({
  page,
}) => {
  await page.route(CRIB_TABLE_FILE, (route) => route.abort());
  await blockGoogleAnalytics(page);
  await page.goto("/?seed=e2e");
  const checkboxes = page.getByRole("checkbox");
  await checkboxes.nth(0).click();
  await checkboxes.nth(1).click();

  const alert = page.getByRole("alert");
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(alert).toHaveText(FAILED);
  await expect(page.getByRole("status")).toHaveText("");

  await retry.focus();
  await page.keyboard.press("Enter");

  await expect(retry).toBeFocused();
  await expect(retry).toHaveAccessibleDescription("Failed to load analysis.");
  await expect(alert).toHaveText(FAILED);
});
