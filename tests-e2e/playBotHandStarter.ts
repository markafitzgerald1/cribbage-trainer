import { type Page, expect } from "@playwright/test";
import { measureNoScroll } from "./playBotHandSetup";

const COUNTED_ROWS = 3;
const NORMAL_TEXT = 1;
const LARGER_TEXT = 1.3;
const DOUBLE_TEXT = 2;
// A mini card is 0.9em wide in text 1.7 times its row's; rounding needs the slack.
const MIN_CARD_EMS = 1.5;

// Lists what is wrong with the starter in each closed counted row, at each text size.
const findStarterFaults = (
  panel: HTMLElement,
  {
    minimumCard,
    normal,
    rows,
    zooms,
  }: {
    minimumCard: number;
    normal: number;
    rows: number;
    zooms: readonly number[];
  },
) => {
  const boxOf = (element: Element) => element.getBoundingClientRect();
  const faultsIn = (row: Element, zoom: number) => {
    const sum = row.querySelector(':scope > [aria-hidden="true"]') as Element;
    const outlined = sum.querySelector(":scope > span") as Element;
    const starter = boxOf(outlined);
    const cards = [...row.children]
      .slice(0, [...row.children].indexOf(sum))
      .filter((child) => child.querySelector("svg") !== null)
      .map((child) => boxOf(child.firstElementChild as Element));
    const last = cards.pop() as DOMRect;
    const { outlineOffset, outlineStyle, outlineWidth } =
      getComputedStyle(outlined);
    const reach = parseFloat(outlineOffset) + parseFloat(outlineWidth);
    const outer = boxOf(row);
    const plus = document.createRange();
    plus.selectNodeContents(sum.firstChild as ChildNode);
    const { bottom, top } = plus.getBoundingClientRect();
    // Only larger text may push the starter to the next line.
    const isBelow = zoom !== normal && starter.top >= last.bottom;
    const isBeside =
      starter.left - reach > last.right && starter.top < last.bottom;
    const least = minimumCard * parseFloat(getComputedStyle(row).fontSize);
    const starterCard = outlined.firstElementChild?.firstElementChild;
    return [
      ...(isBelow || isBeside ? [] : ["not after"]),
      ...(bottom > starter.top && top < starter.bottom ? [] : ["lone plus"]),
      ...(outlineStyle === "dashed" ? [] : ["no dashed outline"]),
      ...(starter.top - reach >= outer.top &&
      starter.bottom + reach <= outer.bottom &&
      starter.left - reach >= outer.left &&
      starter.right + reach <= outer.right
        ? []
        : ["outline leaves the row"]),
      ...([...cards, last, boxOf(starterCard as Element)].every(
        ({ width }) => width >= least,
      )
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

export const expectStarterInCountedRows = async (page: Page, name: string) => {
  const panel = page.getByRole("region", { name: "Hand complete" });
  await expect(
    panel.locator("summary", { hasText: `with starter ${name}` }),
  ).toHaveCount(COUNTED_ROWS);
  const checked = {
    minimumCard: MIN_CARD_EMS,
    normal: NORMAL_TEXT,
    rows: COUNTED_ROWS,
    zooms: [NORMAL_TEXT, LARGER_TEXT, DOUBLE_TEXT],
  };
  expect(await panel.evaluate(findStarterFaults, checked)).toStrictEqual([]);
  const { regionOverflowX } = await measureNoScroll(page);
  expect(regionOverflowX).toBe(0);
};
