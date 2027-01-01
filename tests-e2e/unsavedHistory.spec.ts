import { type Locator, type Page, expect, test } from "@playwright/test";
import {
  applyViewportSize,
  exactTextMatch,
  finishTransitions,
  requireBoundingBox,
} from "./layoutMeasurements";
import { blockGoogleAnalytics } from "./blockGoogleAnalytics";

const NOTICE =
  "Your history isn't being saved. Reload, or check that your browser lets this site store data.";
const PHONE = { height: 800, width: 412 };

// Refuses only the history's own write, as a full store would, while the switch is on.
const refuseHistoryWrites = (page: Page) =>
  page.addInitScript(() => {
    const write: Storage["setItem"] = Reflect.get(Storage.prototype, "setItem");
    Storage.prototype.setItem = function setItem(key, value) {
      if (
        key.startsWith("discardTally") &&
        !document.documentElement.hasAttribute("data-allow-saving")
      ) {
        throw new DOMException("Full", "QuotaExceededError");
      }
      write.call(this, key, value);
    };
  });

const deal = (page: Page) =>
  page.getByRole("button", { ...exactTextMatch, name: "Deal" });

// To the pixel, as WebKit shifts the Deal button by hundredths between reads.
const wholePixels = async (locator: Locator) =>
  Object.values(await requireBoundingBox(locator)).map(Math.round);

// Deal, then the six whole cards.
const boardBoxes = async (page: Page) => [
  await wholePixels(deal(page)),
  ...(await Promise.all(
    (await page.locator("ul").first().locator("label").all()).map(wholePixels),
  )),
];

// The cards can still be moving into place just after the page loads.
const settledBoardBoxes = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await finishTransitions(page);
  return boardBoxes(page);
};

const visibleNotice = (page: Page) => page.locator("p", { hasText: NOTICE });

test("says when history is not saved, without moving the board", async ({
  page,
}) => {
  await blockGoogleAnalytics(page);
  await refuseHistoryWrites(page);
  await page.goto("/");
  await applyViewportSize(page, PHONE);
  await expect(visibleNotice(page)).toHaveCount(0);
  const before = await settledBoardBoxes(page);

  await deal(page).click();

  await expect(visibleNotice(page)).toBeInViewport({ ratio: 1 });
  await expect(page.locator("[data-history-saving]")).toHaveText(NOTICE);
  await expect(deal(page)).toBeInViewport({ ratio: 1 });
  await expect.poll(() => settledBoardBoxes(page)).toStrictEqual(before);
  await page.screenshot({ path: "test-results/unsaved-history-412x800.png" });

  await page.evaluate(() => {
    document.documentElement.setAttribute("data-allow-saving", "");
  });
  await deal(page).click();

  await expect(visibleNotice(page)).toHaveCount(0);
  await expect(page.locator("[data-history-saving]")).toHaveText("");
});
