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
const CORNER_INSET = 8;
// A line of the notice at the default font size, rounded up.
const ONE_LINE = 24;
const LAYOUTS = [
  { height: 800, name: "portrait", width: 412 },
  { height: 412, name: "landscape", width: 800 },
];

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

// A screenshot is only saved here, so the warning's look needs its own assertion.
const expectWarningBox = async (page: Page) => {
  const notice = visibleNotice(page);
  await expect(notice).toHaveCSS("border-top-style", "solid");
  await expect(notice).toHaveCSS("border-top-color", "rgb(255, 183, 77)");
  await expect(notice).toHaveCSS("background-color", "rgb(74, 39, 15)");
  await expect(notice.locator("[aria-hidden]")).toBeVisible();
};

// How many lines of the words the button is drawn over.
const linesUnderButton = (button: Locator) =>
  button.evaluate((node) => {
    const under = node.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(node.nextSibling as Node);
    return Array.from(range.getClientRects()).filter(
      (line) =>
        line.left < under.right &&
        line.right > under.left &&
        line.top < under.bottom &&
        line.bottom > under.top,
    ).length;
  });

/*
 * In the corner, with the text flowing around it. The first line is shorter for
 * it, so some fonts wrap one line more: never more than that.
 */
const expectDismissal = async (page: Page) => {
  const notice = visibleNotice(page);
  const button = page.getByRole("button", {
    ...exactTextMatch,
    name: "Dismiss",
  });
  const box = await requireBoundingBox(notice);
  const corner = await requireBoundingBox(button);
  for (const inset of [
    box.x + box.width - corner.x - corner.width,
    corner.y - box.y,
  ]) {
    expect(inset).toBeGreaterThanOrEqual(0);
    expect(inset).toBeLessThanOrEqual(CORNER_INSET);
  }
  expect(await linesUnderButton(button)).toBe(0);

  // A hidden button has no role, so it is found by element here.
  const element = notice.locator("button");
  await element.evaluate((node) => {
    node.style.display = "none";
  });
  const bare = await requireBoundingBox(notice);
  expect(box.height - bare.height).toBeLessThanOrEqual(ONE_LINE);
  await element.evaluate((node) => {
    node.style.display = "";
  });

  await button.focus();
  await page.keyboard.press("Enter");

  await expect(notice).toHaveCount(0);
  await expect(page.locator("[tabindex='-1']:focus")).toBeVisible();
};

for (const { name, ...viewport } of LAYOUTS) {
  test(`says when history is not saved in ${name}, without moving the board`, async ({
    page,
  }) => {
    await blockGoogleAnalytics(page);
    await refuseHistoryWrites(page);
    await page.goto("/");
    await applyViewportSize(page, viewport);
    await expect(visibleNotice(page)).toHaveCount(0);
    const before = await settledBoardBoxes(page);

    await deal(page).click();

    await expect(visibleNotice(page)).toBeInViewport({ ratio: 1 });
    await expectWarningBox(page);
    await expect(page.locator("[data-history-saving]")).toHaveText(NOTICE);
    await expect(deal(page)).toBeInViewport({ ratio: 1 });
    await expect.poll(() => settledBoardBoxes(page)).toStrictEqual(before);
    await page.screenshot({
      path: `test-results/unsaved-history-${viewport.width}x${viewport.height}.png`,
    });
    await expectDismissal(page);

    await page.evaluate(() => {
      document.documentElement.setAttribute("data-allow-saving", "");
    });
    await deal(page).click();

    await expect(visibleNotice(page)).toHaveCount(0);
    await expect(page.locator("[data-history-saving]")).toHaveText("");
  });
}
