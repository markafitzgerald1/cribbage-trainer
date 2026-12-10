import { type Page, expect, test } from "@playwright/test";
import { renderThenSelectTwoDiscards } from "./renderThenSelectTwoDiscards";

test.use({ storageState: { cookies: [], origins: [] } });

const installBanner = (page: Page) =>
  page.getByRole("region", { name: "Install Cribbage Trainer" });

test("a phone explains how to add the app after a first discard", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Phones only");
  await page.goto("/");
  const banner = installBanner(page);

  // A first-time visitor is not asked before doing anything.
  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await expect(banner).toBeHidden();

  // Nor while the analytics question is still open.
  await renderThenSelectTwoDiscards(page, "");
  const decline = page.getByRole("button", { exact: true, name: "Decline" });
  await expect(decline).toBeVisible();
  await expect(banner).toBeHidden();

  await decline.click();
  await expect(banner).toContainText(/add to home screen/iu);

  await banner.getByRole("button", { name: "Not now" }).click();
  await expect(banner).toBeHidden();
  await page.reload();

  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await expect(banner).toBeHidden();
});

test("an install offer fired before the app mounts is kept", async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile || browserName !== "chromium", "Desktop Chromium only");
  // Module scripts have run by DOMContentLoaded, but React has not yet committed.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      window.dispatchEvent(
        Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
          prompt: () => Promise.resolve(),
          userChoice: Promise.resolve({ outcome: "accepted" }),
        }),
      );
    });
  });

  await renderThenSelectTwoDiscards(page, "", true);

  await expect(
    installBanner(page).getByRole("button", { exact: true, name: "Install" }),
  ).toBeVisible();
});
