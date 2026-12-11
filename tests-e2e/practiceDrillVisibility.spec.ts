import { type Locator, type Page, expect, test } from "@playwright/test";
import {
  expectPanelActionReachable,
  expectPanelContentReachable,
  expectPracticeComparisonsReachable,
  openEarlierTableTrainer,
  selectTwoDiscards,
  startDrillOnFirstMistake,
} from "./practiceDrillSetup";
import { applyViewportSize } from "./layoutMeasurements";
import { practiceTableBaselines } from "./practiceTableBaselines";
import { waitForAnalysis } from "./renderThenSelectTwoDiscards";

const settings = [
  { height: 1000, name: "desktop XLarge portrait", root: 24, width: 800 },
  { height: 800, name: "desktop XLarge landscape", root: 24, width: 1280 },
  {
    height: 600,
    name: "desktop XLarge short landscape",
    root: 24,
    width: 1280,
  },
  { height: 844, name: "mobile 125% portrait", root: 20, width: 390 },
  { height: 915, name: "Pixel 125% portrait", root: 20, width: 412 },
  { height: 340, name: "mobile 125% short landscape", root: 20, width: 844 },
];

const PIXEL_WIDTH = 412;
const SIDE_BY_SIDE_RATIO = 1.2;
const SHORT_LANDSCAPE_HEIGHT = 600;
const ABOVE_COMPARISON_COUNT = 2;
const COMPARISON_COUNT = 2;
const MIN_READABLE_FOOTER_FONT_PX = 12;
const MIN_FOOTER_GAP_PX = 2;
const FOOTER_GAP_TOLERANCE_PX = 1;
// Far enough inside a corner to clear the button's 4px border radius.
const CORNER_INSET_PX = 2;
const CENTER_FRACTION = 0.5;

const measurePractice = (panel: Locator) =>
  panel.evaluate((element) => {
    const panelRect = element.getBoundingClientRect();
    const rectangle = (target: Element) => {
      const bounds = target.getBoundingClientRect();
      return {
        bottom: bounds.bottom,
        height: bounds.height,
        inViewport:
          bounds.top >= 0 &&
          bounds.bottom <= innerHeight &&
          bounds.left >= 0 &&
          bounds.right <= innerWidth,
        insidePanel:
          bounds.top >= panelRect.top &&
          bounds.bottom <= panelRect.bottom &&
          bounds.left >= panelRect.left &&
          bounds.right <= panelRect.right,
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
      };
    };
    const verdict = element.lastElementChild as HTMLElement;
    const contents = [...verdict.children].map((child) => ({
      ...rectangle(child),
      children: [...child.querySelectorAll(":scope > *, :scope > div > *")].map(
        rectangle,
      ),
      text: child.textContent,
    }));
    const table = document.querySelector("table") as HTMLElement;
    const container = table.parentElement as HTMLElement;
    const header = table.querySelector("thead") as HTMLElement;
    const headerBottom = header.getBoundingClientRect().bottom;
    const rows = [...table.querySelectorAll("tbody tr")].map((row) =>
      row.getBoundingClientRect(),
    );
    const clip = { bottom: innerHeight, top: headerBottom };
    for (
      let node: HTMLElement | null = container;
      node;
      node = node.parentElement
    ) {
      if (getComputedStyle(node).overflowY !== "visible") {
        const bounds = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        clip.top = Math.max(
          clip.top,
          bounds.top + parseFloat(style.borderTopWidth),
        );
        clip.bottom = Math.min(
          clip.bottom,
          bounds.bottom - parseFloat(style.borderBottomWidth),
          bounds.top + node.clientTop + node.clientHeight,
        );
      }
    }
    const figure = table.closest("figure") as HTMLElement;
    const tally = figure.nextElementSibling as HTMLElement;
    return {
      backgroundAttachment: getComputedStyle(element).backgroundAttachment,
      backgroundImage: getComputedStyle(element).backgroundImage,
      backgroundSize: getComputedStyle(element).backgroundSize,
      clientHeight: element.clientHeight,
      contents,
      deviceScaleFactor: devicePixelRatio,
      figure: rectangle(figure),
      footer: rectangle(tally),
      footerFontSize: Math.min(
        ...[tally, ...tally.querySelectorAll("*")]
          .filter(
            (node) =>
              node.checkVisibility() &&
              [...node.childNodes].some(
                (child) =>
                  child.nodeType === Node.TEXT_NODE &&
                  (child.textContent ?? "").trim() !== "",
              ),
          )
          .map((node) => parseFloat(getComputedStyle(node).fontSize)),
      ),
      footerGap:
        tally.getBoundingClientRect().top -
        figure.getBoundingClientRect().bottom,
      footerMargin: getComputedStyle(tally).marginTop,
      gridGap: getComputedStyle(tally.parentElement as Element).rowGap,
      overflowY: getComputedStyle(element).overflowY,
      paddingRight: parseFloat(getComputedStyle(element).paddingRight),
      panel: rectangle(element),
      rootFont: getComputedStyle(document.documentElement).fontSize,
      scrollHeight: element.scrollHeight,
      scrollTop: element.scrollTop,
      table: {
        clientHeight: container.clientHeight,
        fullyVisibleRows: rows.filter(
          (row) => row.top >= clip.top && row.bottom <= clip.bottom,
        ).length,
      },
    };
  });

const expectScrollCue = (
  measurements: Awaited<ReturnType<typeof measurePractice>>,
) => {
  expect(measurements.overflowY).toBe("auto");
  expect(measurements.backgroundAttachment).toContain("local");
  expect(measurements.backgroundAttachment).toContain("scroll");
  expect(measurements.backgroundSize).toBe(
    "4px 12px, 4px 12px, 4px 6px, 4px 6px",
  );
  expect(measurements.backgroundImage).toContain("50%");
  const cueClearance = 6;
  expect(measurements.paddingRight).toBeGreaterThanOrEqual(cueClearance);
};

const expectPracticeContents = async (
  panel: Locator,
  measurements: Awaited<ReturnType<typeof measurePractice>>,
  shortLandscape: boolean,
) => {
  expect(measurements.scrollTop).toBe(0);
  expect(measurements.panel.inViewport).toBe(true);
  for (const [index, content] of measurements.contents.entries()) {
    if (!shortLandscape || index < ABOVE_COMPARISON_COUNT) {
      expect.soft(content.insidePanel, content.text ?? "actions").toBe(true);
      expect.soft(content.inViewport, content.text ?? "actions").toBe(true);
      for (const child of content.children) {
        expect.soft(child.insidePanel).toBe(true);
        expect.soft(child.inViewport).toBe(true);
      }
    }
  }
  if (shortLandscape) {
    expectScrollCue(measurements);
    await expectPracticeComparisonsReachable(panel);
    await expectPanelContentReachable(
      panel,
      panel.getByText(/Tables changed since this decision/u),
    );
    await panel.evaluate((element) => {
      element.scrollTop = 0;
    });
  } else {
    expect(measurements.scrollHeight).toBeLessThanOrEqual(
      measurements.clientHeight,
    );
  }
};

// Scrolls only the container a user can scroll, so a clipped button stays clipped.
const expectFooterActionsReachable = async (page: Page) => {
  const grid = await page
    .locator("[class*='dynamic-ui']")
    .first()
    .evaluate((element) => {
      const overflows = element.scrollHeight > element.clientHeight;
      element.scrollTop = element.scrollHeight;
      return { overflowY: getComputedStyle(element).overflowY, overflows };
    });
  if (grid.overflows) expect(["auto", "scroll"]).toContain(grid.overflowY);
  await ["Quality trend", "Practice queue"].reduce(async (previous, name) => {
    await previous;
    const action = page.getByRole("button", { exact: true, name });
    await expect(action).toBeEnabled();
    const pointsHit = await action.evaluate(
      (element, { center, inset }) => {
        const bounds = element.getBoundingClientRect();
        const points = [
          { across: bounds.left + inset, down: bounds.top + inset },
          { across: bounds.right - inset, down: bounds.top + inset },
          { across: bounds.left + inset, down: bounds.bottom - inset },
          { across: bounds.right - inset, down: bounds.bottom - inset },
          {
            across: bounds.left + bounds.width * center,
            down: bounds.top + bounds.height * center,
          },
        ];
        return points.every(({ across, down }) =>
          element.contains(document.elementFromPoint(across, down)),
        );
      },
      { center: CENTER_FRACTION, inset: CORNER_INSET_PX },
    );
    expect(pointsHit, name).toBe(true);
  }, Promise.resolve());
};

const expectComparisonLines = (
  measurements: Awaited<ReturnType<typeof measurePractice>>,
) => {
  const rows = measurements.contents.slice(
    ABOVE_COMPARISON_COUNT,
    ABOVE_COMPARISON_COUNT + COMPARISON_COUNT,
  );
  for (const row of rows) {
    expect
      .soft(Math.max(...row.children.map((child) => child.top)))
      .toBeLessThan(Math.min(...row.children.map((child) => child.bottom)));
  }
};

const revealPractice = async (
  page: Page,
  setting: (typeof settings)[number],
  successful: boolean,
) => {
  await openEarlierTableTrainer(page);
  await startDrillOnFirstMistake(page);
  await applyViewportSize(page, {
    height: setting.height,
    width: setting.width,
  });
  await page.addStyleTag({
    content: `html { font-size: ${setting.root}px; }`,
  });
  await expectPanelActionReachable(page, "Check discard");
  await expectPanelActionReachable(page, "Exit drill");
  const actions = page
    .getByRole("region", { name: "Practice drill" })
    .locator(":scope > div > :first-child");
  await expect(actions).toContainText("Practice");
  await expect(
    actions.getByRole("button", { name: "Check discard" }),
  ).toBeVisible();
  if (successful) {
    await page.getByRole("checkbox", { name: /^Keep 10/u }).click();
    await page.getByRole("checkbox", { name: /^Keep 5/u }).click();
  } else {
    await selectTwoDiscards(page);
  }
  await page.getByRole("button", { name: "Check discard" }).click();
  await waitForAnalysis(page);
  await expect(
    page.locator("figcaption").filter({
      hasText: successful ? /^Optimal/u : /^Sub-optimal/u,
    }),
  ).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.getByRole("table").evaluate((element) => {
    const figure = element.closest("figure") as HTMLElement;
    (figure.parentElement as HTMLElement).scrollTop = 0;
    (element.parentElement as HTMLElement).scrollTop = 0;
  });
};

for (const setting of settings) {
  test.describe(setting.name, () => {
    if (setting.width === PIXEL_WIDTH) test.use({ deviceScaleFactor: 2.625 });

    for (const successful of [false, true]) {
      test(`revealed ${successful ? "successful retry" : "miss"} stays visible where space permits`, async ({
        page,
      }, testInfo) => {
        await revealPractice(page, setting, successful);
        const panel = page.getByRole("region", { name: "Practice drill" });
        await expect(
          panel.getByText(
            successful
              ? /successful retries toward mastery/u
              : /points behind the best choice/u,
          ),
        ).toBeVisible();
        const measurements = await measurePractice(panel);
        await testInfo.attach("measurements", {
          body: JSON.stringify(measurements),
          contentType: "application/json",
        });
        await testInfo.attach("practice", {
          body: await page.screenshot(),
          contentType: "image/png",
        });
        expect.soft(measurements.contents.at(0)?.text).toMatch(/^Practice/u);
        const baseline = practiceTableBaselines
          .get(testInfo.project.name)
          ?.get(setting.name);
        if (!baseline) throw new Error("Missing table-height baseline");
        expect
          .soft(measurements.table.clientHeight)
          .toBeGreaterThanOrEqual(
            successful ? baseline.successHeight : baseline.missHeight,
          );
        expect
          .soft(measurements.table.fullyVisibleRows)
          .toBeGreaterThanOrEqual(
            successful ? baseline.successRows : baseline.missRows,
          );
        expect
          .soft(measurements.footerGap)
          .toBeGreaterThanOrEqual(MIN_FOOTER_GAP_PX);
        expect
          .soft(measurements.footerGap)
          .toBeLessThanOrEqual(
            parseFloat(measurements.gridGap) + FOOTER_GAP_TOLERANCE_PX,
          );
        expect.soft(Number.isFinite(measurements.footerFontSize)).toBe(true);
        expect
          .soft(measurements.footerFontSize)
          .toBeGreaterThanOrEqual(MIN_READABLE_FOOTER_FONT_PX);
        expectComparisonLines(measurements);
        await expectPracticeContents(
          panel,
          measurements,
          setting.width / setting.height >= SIDE_BY_SIDE_RATIO &&
            setting.height <= SHORT_LANDSCAPE_HEIGHT,
        );
        await expectPanelActionReachable(page, "Draw another");
        await expectPanelActionReachable(page, "Exit drill");
        await expectFooterActionsReachable(page);
      });
    }
  });
}
