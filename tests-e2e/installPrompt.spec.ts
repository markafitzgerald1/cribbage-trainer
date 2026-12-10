import { expect, test } from "@playwright/test";
import { renderThenSelectTwoDiscards } from "./renderThenSelectTwoDiscards";

test.use({ storageState: { cookies: [], origins: [] } });

test("iOS Safari explains Add to Home Screen after a first discard", async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(!isMobile || browserName !== "webkit", "iOS Safari only");
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Install Cribbage Trainer" });

  // A first-time visitor is not asked before doing anything.
  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await expect(banner).toBeHidden();

  await renderThenSelectTwoDiscards(page, "", true);
  await expect(banner).toContainText("Add to Home Screen");

  await banner.getByRole("button", { name: "Not now" }).click();
  await expect(banner).toBeHidden();
  await page.reload();

  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await expect(banner).toBeHidden();
});
