import { expect, test } from "@playwright/test";

test("no request names the hand in its referrer", async ({ page }) => {
  const referrers: string[] = [];
  page.on("request", (request) => {
    const { referer = "" } = request.headers();
    referrers.push(referer);
  });

  await page.goto("/?hand=AS,2H,3D,4C,5S,6H&role=dealer&discard=AS,2H");
  await expect(page.getByRole("table")).toBeVisible();

  expect(referrers.some((referrer) => referrer !== "")).toBe(true);
  expect(
    referrers.filter((referrer) => referrer.includes("hand=")),
  ).toHaveLength(0);
});
