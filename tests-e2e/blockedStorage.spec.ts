import { chromium, expect, test } from "@playwright/test";
import { mkdir, writeFile } from "fs/promises";
import { blockGoogleAnalytics } from "./blockGoogleAnalytics";
import path from "path";
import { waitForAnalysis } from "./renderThenSelectTwoDiscards";

// What "Don't allow sites to save data on your device" writes to a profile.
const BLOCK_SITE_DATA = {
  profile: { default_content_setting_values: { cookies: 2 } },
};

// Literal so the file-path lint rule can see it is fixed; Playwright runs from the repository root.
const PROFILE = "test-results/blocked-site-data";

const launchBlockingSiteData = async (baseURL: string | null) => {
  await mkdir(path.join(PROFILE, "Default"), { recursive: true });
  await writeFile(
    path.join(PROFILE, "Default", "Preferences"),
    JSON.stringify(BLOCK_SITE_DATA),
  );
  // The default headless shell ignores this preference, so the full browser is needed.
  return chromium.launchPersistentContext(PROFILE, {
    ...(baseURL === null ? {} : { baseURL }),
    channel: "chromium",
  });
};

test("stays usable when the browser blocks site data", async ({
  baseURL,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "A Chromium setting");
  // Repeats would open the one profile at the same time.
  test.skip(testInfo.repeatEachIndex > 0, "Runs once");
  const context = await launchBlockingSiteData(baseURL ?? null);
  try {
    const page = await context.newPage();
    const googleRequests = await blockGoogleAnalytics(page);
    await page.goto("/");
    // Proves the setting is in force, so the rest is evidence about blocked storage.
    await expect(
      page.evaluate(() => window.localStorage.length),
    ).rejects.toThrow("SecurityError");

    await page.getByRole("button", { exact: true, name: "Deal" }).click();
    await page.getByRole("checkbox").nth(0).click();
    await page.getByRole("checkbox").nth(1).click();
    await waitForAnalysis(page);
    await page.getByRole("button", { name: "Analytics Settings" }).click();
    await page.getByRole("button", { name: "Allow analytics" }).click();

    await expect(
      page.getByText("Analytics is currently disabled."),
    ).toBeVisible();
    await expect(page.pageErrors()).resolves.toStrictEqual([]);
    expect(googleRequests).toStrictEqual([]);
  } finally {
    await context.close();
  }
});
