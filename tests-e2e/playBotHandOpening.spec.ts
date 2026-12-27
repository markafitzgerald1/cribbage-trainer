import { expect, test } from "@playwright/test";
import { applyViewportSize } from "./layoutMeasurements";
import { measureNoScroll } from "./playBotHandSetup";
import { storeLosses } from "./playLossesSetup";

test("the opening screen shows recent averages and fits a narrow phone", async ({
  page,
}) => {
  await storeLosses(page, [{ discard: 20.6, id: "earlier", pegging: 20.6 }]);
  await applyViewportSize(page, { height: 640, width: 320 });
  await page.goto("/cribbage-trainer/?play=1");

  const recent = page.getByRole("region", {
    name: "Recent hands against the bot",
  });
  await expect(recent).toContainText(
    /Over your last hand, lost per hand: discard 20\.60/u,
  );
  expect((await measureNoScroll(page)).regionOverflowX).toBe(0);
  // Spaced by the section's own gap, not by the browser's heading margins too.
  expect(
    await recent
      .locator("> *")
      .evaluateAll((parts) =>
        parts.map((part) => getComputedStyle(part).marginBlock),
      ),
  ).toStrictEqual(["0px", "0px", "0px"]);
});
