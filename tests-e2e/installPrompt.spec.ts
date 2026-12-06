import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("iOS Safari explains Add to Home Screen until dismissed", async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(!isMobile || browserName !== "webkit", "iOS Safari only");
  await page.goto("/cribbage-trainer");
  const banner = page.getByRole("region", { name: "Install Cribbage Trainer" });

  await expect(banner).toContainText("Add to Home Screen");

  await banner.getByRole("button", { name: "Not now" }).click();
  await expect(banner).toBeHidden();
  await page.reload();

  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await expect(banner).toBeHidden();
});
