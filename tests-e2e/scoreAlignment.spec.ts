import { type Page, expect, test } from "@playwright/test";
import {
  renderThenSelectTwoDiscards,
  waitForAnalysis,
} from "./renderThenSelectTwoDiscards";
import { applyViewportSize } from "./layoutMeasurements";

const SUBPIXEL_TOLERANCE = 0.5;

/*
 * A value wider than its cell's content box starts at the left edge and spills
 * into the right padding despite `text-align: right`, so only geometry sees it.
 */
const measureScoreCells = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("tbody tr > :nth-child(n + 2)")].flatMap(
      (cell) => {
        const value = cell.querySelector("[aria-hidden]");
        return value
          ? [
              {
                gapError:
                  cell.getBoundingClientRect().right -
                  value.getBoundingClientRect().right -
                  parseFloat(getComputedStyle(cell).paddingRight),
                spaceBefore:
                  value.getBoundingClientRect().left -
                  (cell.previousElementSibling
                    ?.querySelector("[aria-hidden]")
                    ?.getBoundingClientRect().right ?? 0),
                text: value.textContent ?? "",
              },
            ]
          : [];
      },
    ),
  );

const expectRightEdges = async (page: Page) => {
  const cells = await measureScoreCells(page);

  expect(cells.some(({ text }) => text.startsWith("−"))).toBe(true);
  expect(cells.some(({ text }) => /^[+\d]/u.test(text))).toBe(true);
  expect(
    cells.filter(({ gapError }) => Math.abs(gapError) > SUBPIXEL_TOLERANCE),
  ).toStrictEqual([]);
  return cells;
};

const expectScoresRightAligned = async (page: Page) => {
  const cells = await expectRightEdges(page);

  expect(cells.filter(({ spaceBefore }) => spaceBefore < 1)).toStrictEqual([]);
};

const windowSizes = [
  { height: 390, width: 844 },
  { height: 720, width: 1280 },
  { height: 844, width: 390 },
];

// A second click on the same header reverses its order.
const sortAndExpectAligned = async (page: Page, column: string) => {
  await page.getByRole("button", { name: `${column}:` }).click();
  await waitForAnalysis(page);
  await expectScoresRightAligned(page);
};

for (const windowSize of windowSizes) {
  test(`keeps every score right-aligned at ${windowSize.width}x${windowSize.height}`, async ({
    page,
  }) => {
    await applyViewportSize(page, windowSize);
    await renderThenSelectTwoDiscards(page, "?seed=1", true);

    await sortAndExpectAligned(page, "Net");
    await sortAndExpectAligned(page, "Net");
    await sortAndExpectAligned(page, "Crib");
    await sortAndExpectAligned(page, "Crib");
  });
}

// Throwing two fives to the opponent is a two-digit loss, one glyph wider than the score columns are sized for.
const TWO_DIGIT_LOSS_QUERY = "?hand=5C,5D,7H,10S,QC,KD&role=pone&discard=5C,5D";

for (const windowSize of windowSizes) {
  test(`keeps a two-digit loss right-aligned at ${windowSize.width}x${windowSize.height}`, async ({
    page,
  }) => {
    await applyViewportSize(page, windowSize);
    await page.goto(`/${TWO_DIGIT_LOSS_QUERY}`);
    await waitForAnalysis(page);

    const cells = await measureScoreCells(page);
    expect(cells.some(({ text }) => /^−\d{2}\./u.test(text))).toBe(true);
    await expectScoresRightAligned(page);
  });
}

// No shipped value is this much wider than its cell, so the spacing is forced to stand in for a wider font.
test("keeps the right edge of a value wider than its cell", async ({
  page,
}) => {
  await applyViewportSize(page, { height: 390, width: 844 });
  await renderThenSelectTwoDiscards(page, "?seed=1", true);
  await page.addStyleTag({
    content: "tbody tr > :nth-child(n + 2) { letter-spacing: 0.3em; }",
  });

  await expectRightEdges(page);
});
