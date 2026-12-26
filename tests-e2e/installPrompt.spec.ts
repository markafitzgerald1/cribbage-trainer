import { type Page, expect, test } from "@playwright/test";
import { applyViewportSize } from "./layoutMeasurements";
import { renderThenSelectTwoDiscards } from "./renderThenSelectTwoDiscards";

test.use({ storageState: { cookies: [], origins: [] } });

const rowGapAllowance = 160;

const installBanner = (page: Page) =>
  page.getByRole("region", { name: "Install Cribbage Trainer" });

test("a phone explains how to add the app after a first discard", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Phones only");
  // An immediate answer, so a hidden offer after the reload is not one still waiting.
  await page.addInitScript(() => {
    Object.assign(navigator, {
      getInstalledRelatedApps: () => Promise.resolve([]),
    });
  });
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
  // The Android menu hint is hidden until the browser answers, so a reload alone cannot show the dismissal was saved.
  await expect
    .poll(() =>
      page.evaluate(
        (suffix) =>
          Object.keys(localStorage).some((key) =>
            key.startsWith(`cribbage_trainer_install_dismissed${suffix}`),
          ),
        "",
      ),
    )
    .toBe(true);
  await page.reload();

  await expect(page.getByRole("table")).toBeVisible();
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

test("the install offer leaves the analysis table in view on a short landscape phone", async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile || browserName !== "chromium", "Desktop Chromium only");
  await applyViewportSize(page, { height: 323, width: 839 });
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

  const banner = installBanner(page);
  await expect(banner).toBeVisible();
  const table = page.getByRole("table");
  await expect(table).toBeInViewport();
  // The table scrolls inside its grid cell, so its own box runs on past what is on screen.
  const cellBottom = await table.evaluate((element) => {
    let cell = element;
    while (cell.parentElement?.className.includes("dynamic-ui") === false) {
      cell = cell.parentElement;
    }
    return cell.getBoundingClientRect().bottom;
  });
  const bannerBox = await banner.boundingBox();
  // The offer must not sit on top of the analysis it shares the screen with.
  expect(bannerBox?.y ?? 0).toBeGreaterThanOrEqual(cellBottom);
  // Nor be pushed away from it, out of reach.
  expect(bannerBox?.y ?? 0).toBeLessThanOrEqual(cellBottom + rowGapAllowance);
});
