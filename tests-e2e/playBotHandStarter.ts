import { type Page, expect } from "@playwright/test";
import { measureNoScroll } from "./playBotHandSetup";
import { requireBoundingBox } from "./layoutMeasurements";

const COUNTED_ROWS = 3;
const NORMAL_TEXT = 1;
const LARGER_TEXT = 1.3;
const DOUBLE_TEXT = 2;
const CHECKED = {
  cardsInRow: 5,
  // A mini card is 0.9em wide in text 1.7 times its row's; rounding needs the slack.
  minimumCard: 1.5,
  normal: NORMAL_TEXT,
  rows: COUNTED_ROWS,
  zooms: [NORMAL_TEXT, LARGER_TEXT, DOUBLE_TEXT],
};

// Lists what is wrong with the cards of each closed counted row, at each text size.
const findStarterFaults = (
  panel: HTMLElement,
  {
    cardsInRow,
    face,
    minimumCard,
    normal,
    rows,
    zooms,
  }: typeof CHECKED & { readonly face: string },
) => {
  const boxOf = (element: Element) => element.getBoundingClientRect();
  const faultsIn = (row: Element, zoom: number) => {
    const dashed = [...row.querySelectorAll("span")].filter(
      (span) => getComputedStyle(span).outlineStyle === "dashed",
    );
    const [outlined] = dashed;
    if (typeof outlined === "undefined" || dashed.length > 1) {
      return [`${dashed.length} outlined cards`];
    }
    const { outlineOffset, outlineWidth } = getComputedStyle(outlined);
    const reach = parseFloat(outlineOffset) + parseFloat(outlineWidth);
    const starter = boxOf(outlined);
    const outer = boxOf(row);
    // The label inside each card is a div, and the card is what holds it.
    const cards = [...row.querySelectorAll("div")].map((label) => ({
      box: boxOf(label.parentElement as Element),
      isStarter: outlined.contains(label),
    }));
    const others = cards.filter(({ isStarter }) => !isStarter);
    const least = minimumCard * parseFloat(getComputedStyle(row).fontSize);
    const touchesOutline = ({ bottom, left, right, top }: DOMRect) =>
      left < starter.right + reach &&
      right > starter.left - reach &&
      top < starter.bottom + reach &&
      bottom > starter.top - reach;
    const lines = new Set(cards.map(({ box }) => Math.round(box.top)));
    return [
      ...(cards.length === cardsInRow ? [] : [`${cards.length} cards`]),
      ...(outlined.textContent === face && parseFloat(outlineWidth) > 0
        ? []
        : ["starter not outlined"]),
      // Only larger text may push a card to the next line.
      ...(zoom === normal && lines.size > 1 ? ["cards on two lines"] : []),
      ...(others.some(({ box }) => touchesOutline(box))
        ? ["outline meets a card"]
        : []),
      ...(starter.top - reach >= outer.top &&
      starter.bottom + reach <= outer.bottom &&
      starter.left - reach >= outer.left &&
      starter.right + reach <= outer.right
        ? []
        : ["outline leaves the row"]),
      ...(cards.every(({ box }) => box.width >= least)
        ? []
        : ["shrunken card"]),
    ];
  };
  const faults = zooms.flatMap((zoom) => {
    panel.style.fontSize = `${zoom}em`;
    const inRows = [...panel.querySelectorAll("summary")]
      .slice(0, rows)
      .flatMap((row, index) =>
        faultsIn(row, zoom).map((fault) => `${fault} in row ${index + 1}`),
      );
    const overflows = panel.scrollWidth > panel.clientWidth;
    return [...inRows, ...(overflows ? ["sideways overflow"] : [])].map(
      (fault) => `${fault} at text zoom ${zoom}`,
    );
  });
  panel.style.fontSize = "";
  return faults;
};

export const expectStarterInCountedRows = async (page: Page, face: string) => {
  const panel = page.getByRole("region", { name: "Hand complete" });
  await expect(
    panel.locator("summary", { hasText: `${face} starter` }),
  ).toHaveCount(COUNTED_ROWS);
  expect(
    await panel.evaluate(findStarterFaults, { ...CHECKED, face }),
  ).toStrictEqual([]);
  const { regionOverflowX } = await measureNoScroll(page);
  expect(regionOverflowX).toBe(0);
};

const ALIGNED = 1;

// The starter has its own labeled row, ended by a line, above every played card.
export const expectStarterSetApart = async (page: Page, face: string) => {
  const history = page.getByRole("list", { name: "Pegging history" });
  const row = history.locator("..").locator("> div").first();
  await expect(row).toHaveText(`Starter${face}`);
  const card = row.locator("span", { hasText: face }).first();
  await expect(card).toHaveCSS("outline-style", "dashed");
  await expect(row).toHaveCSS("border-bottom-style", "solid");
  const line = await requireBoundingBox(row);
  const starter = await requireBoundingBox(card);
  const label = await requireBoundingBox(
    page.getByText("Starter", { exact: true }),
  );
  const seat = await requireBoundingBox(
    page.getByText("Bot", { exact: true }).first(),
  );
  const firstPlayed = await requireBoundingBox(
    history.locator("li > :last-child").first(),
  );
  const { reach, rule } = await card.evaluate((outlined) => {
    const { outlineOffset, outlineWidth } = getComputedStyle(outlined);
    const { borderBottomWidth } = getComputedStyle(
      outlined.parentElement?.parentElement as Element,
    );
    return {
      reach: parseFloat(outlineOffset) + parseFloat(outlineWidth),
      rule: parseFloat(borderBottomWidth),
    };
  });
  const lineBottom = line.y + line.height;
  expect(Math.abs(starter.x - firstPlayed.x)).toBeLessThanOrEqual(ALIGNED);
  expect(Math.abs(label.x - seat.x)).toBeLessThanOrEqual(ALIGNED);
  expect(starter.y + starter.height + reach).toBeLessThan(lineBottom - rule);
  expect(label.x + label.width).toBeLessThan(starter.x - reach);
  expect(firstPlayed.y).toBeGreaterThan(lineBottom);
  const { regionOverflowX } = await measureNoScroll(page);
  expect(regionOverflowX).toBe(0);
};
