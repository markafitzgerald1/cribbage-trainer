import { expect, test } from "@playwright/test";
import { requireBoundingBox } from "./layoutMeasurements";

const gestureBarHeight = 48;

/*
 * Only `viewport-fit=cover` lets Android draw the page behind its gesture bar,
 * so the bar shows the theme's own felt. The insets then keep controls above it.
 */
test("draws behind the gesture bar and keeps the bottom control above it", async ({
  browserName,
  page,
}) => {
  test.skip(browserName !== "chromium", "Safe-area override needs CDP");
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { bottom: gestureBarHeight },
  });
  await page.goto("/");

  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /viewport-fit=cover/u,
  );

  // A first visit puts the consent buttons lowest on the page.
  const lowestControl = await requireBoundingBox(
    page.getByRole("button", { exact: true, name: "Decline" }),
  );
  const viewportHeight = page.viewportSize()?.height ?? 0;

  expect(lowestControl.y + lowestControl.height).toBeLessThanOrEqual(
    viewportHeight - gestureBarHeight,
  );
});
