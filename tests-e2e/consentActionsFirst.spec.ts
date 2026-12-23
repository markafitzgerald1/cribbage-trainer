import {
  applyViewportSize,
  phoneLandscapeViewport,
  requireBoundingBox,
} from "./layoutMeasurements";
import { expect, test } from "@playwright/test";

// Mobile Chrome in landscape covers the page bottom, so the choices must precede the disclosure.
test("first-run consent actions sit above the disclosure text in phone landscape", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.goto("/");

  const disclosure = await requireBoundingBox(
    page.getByText(/Google Analytics stays off unless you accept/u),
  );
  const actions = await Promise.all(
    ["Accept", "Decline"].map((name) =>
      requireBoundingBox(page.getByRole("button", { exact: true, name })),
    ),
  );
  for (const action of actions) {
    expect(action.y + action.height).toBeLessThanOrEqual(disclosure.y);
  }
});
