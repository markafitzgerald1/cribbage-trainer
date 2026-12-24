import { type Page, expect } from "@playwright/test";
import { measureNoScroll } from "./playBotHandSetup";

const COUNTED_ROWS = 3;
const NORMAL_TEXT = 1;
const LARGER_TEXT = 1.3;
const DOUBLE_TEXT = 2;

// Lists what is wrong with the starter in each closed counted row, at each text size.
const findStarterFaults = (
  panel: HTMLElement,
  { rows, zooms }: { rows: number; zooms: readonly number[] },
) => {
  const boxOf = (element: Element) => element.getBoundingClientRect();
  const faultsIn = (row: Element) => {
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
    const isBelow = starter.top >= last.bottom;
    return [
      ...(isBelow || starter.left - reach > last.right ? [] : ["not after"]),
      ...(bottom > starter.top && top < starter.bottom ? [] : ["lone plus"]),
      ...(outlineStyle === "dashed" ? [] : ["no dashed outline"]),
      ...(starter.top - reach >= outer.top &&
      starter.bottom + reach <= outer.bottom &&
      starter.right + reach <= outer.right
        ? []
        : ["outline leaves the row"]),
      ...(boxOf(outlined.querySelector("svg") as Element).width ===
      boxOf(row.querySelector("svg") as Element).width
        ? []
        : ["another card size"]),
    ];
  };
  const faults = zooms.flatMap((zoom) => {
    panel.style.fontSize = `${zoom}em`;
    return [...panel.querySelectorAll("summary")]
      .slice(0, rows)
      .flatMap((row, index) =>
        faultsIn(row).map(
          (fault) => `${fault} in row ${index + 1} at text zoom ${zoom}`,
        ),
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
    rows: COUNTED_ROWS,
    zooms: [NORMAL_TEXT, LARGER_TEXT, DOUBLE_TEXT],
  };
  expect(await panel.evaluate(findStarterFaults, checked)).toStrictEqual([]);
  const { regionOverflowX } = await measureNoScroll(page);
  expect(regionOverflowX).toBe(0);
};
