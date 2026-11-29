import { type Page, expect, test } from "@playwright/test";
import {
  applyViewportSize,
  constantHandQuery,
  phonePortraitViewport,
  requireBoundingBox,
  rightEdge,
} from "./layoutMeasurements";
import { DISCARD_TALLY_KEY_PREFIX } from "../src/ui/discardTallyKeyPrefix";
import { LARGE_ROOT_FONT } from "./practiceDrillSetup";
import { expectChipsFullyVisible } from "./chipContainment";
import { renderThenSelectTwoDiscards } from "./renderThenSelectTwoDiscards";

const SHORT_PORTRAIT_HEIGHT = 640;
const GRANULARITY_CHIP_COUNT = 5;
const CRIB_ROLE_CHIP_COUNT = 3;
const YEAR = 2026;
const MONTH = 7;
const START_DAY = 10;
const HOUR = 12;
const SKIP_DAY_ONE = 10;
const SKIP_DAY_TWO = 15;
const SKIP_HOUR = 14;
const DAY_STEP_DIVISOR = 3;
const OPTIMAL_STEP_DIVISOR = 3;
const ROLE_STEP_DIVISOR = 2;
const LOSS_TIER_STEP = 0.25;
const MODULO_TIERS = 4;
const SEED_DECISIONS = 25;
const LONG_HISTORY_DECISIONS = 120;
const CAPPED_HISTORY_DECISIONS = 10_000;

const selectTrendRadio = async (page: Page, name: string, label = name) => {
  const dialog = page
    .getByRole("heading", { name: "Decision quality over time" })
    .locator("..");

  await dialog
    .getByText(label, { exact: true })
    .and(dialog.locator("label"))
    .click();
  await expect(dialog.getByRole("radio", { exact: true, name })).toBeChecked();
};

const trendTallyOf = (decisions: number) => {
  const records = Array.from({ length: decisions }, (_, index) => ({
    at: new Date(
      YEAR,
      MONTH,
      START_DAY + Math.floor(index / DAY_STEP_DIVISOR),
      HOUR,
      0,
      0,
    ).getTime(),
    cribRole: index % ROLE_STEP_DIVISOR === 0 ? "Dealer" : "Pone",
    expectedPointsLoss:
      index % OPTIMAL_STEP_DIVISOR === 0
        ? 0
        : LOSS_TIER_STEP * ((index % MODULO_TIERS) + 1),
    handKey: `h-${index}`,
    isOptimal: index % OPTIMAL_STEP_DIVISOR === 0,
    isPractice: false,
  }));
  const skipped = [
    { at: new Date(YEAR, MONTH, SKIP_DAY_ONE, SKIP_HOUR, 0, 0).getTime() },
    { at: new Date(YEAR, MONTH, SKIP_DAY_TWO, SKIP_HOUR, 0, 0).getTime() },
  ];

  return {
    lifetime: {
      decisions,
      expectedPointsLossTotal: records.reduce(
        (total, record) => total + record.expectedPointsLoss,
        0,
      ),
      optimalDecisions: records.filter((record) => record.isOptimal).length,
      skippedHands: skipped.length,
    },
    records,
    revision: 1,
    skipped,
    version: 1,
  };
};

const storeTrendTally = ({
  keyPrefix,
  tally,
}: {
  readonly keyPrefix: string;
  readonly tally: ReturnType<typeof trendTallyOf>;
}) => {
  window.localStorage.setItem(
    keyPrefix + new URL(document.baseURI).pathname,
    JSON.stringify(tally),
  );
};

test.describe("decision quality over time trend dialog", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(storeTrendTally, {
      keyPrefix: DISCARD_TALLY_KEY_PREFIX,
      tally: trendTallyOf(SEED_DECISIONS),
    });
    await renderThenSelectTwoDiscards(page, constantHandQuery, true);
  });

  test("opens quality trend dialog and renders summary cards, chart, and breakdown", async ({
    page,
  }) => {
    const trendButton = page.getByRole("button", { name: "Quality trend" });
    await expect(trendButton).toBeVisible();
    await trendButton.click();

    const dialogHeading = page.getByRole("heading", {
      name: "Decision quality over time",
    });
    await expect(dialogHeading).toBeVisible();

    await expect(
      page.getByRole("columnheader", { name: "Decisions" }),
    ).toBeVisible();
    await expect(
      page.getByRole("cell", { exact: true, name: "20" }),
    ).toBeVisible();

    const chart = page.getByRole("group", {
      name: "Decision quality over time trend chart",
    });
    await expect(chart).toBeVisible();

    await expect(
      page.getByRole("cell", { exact: true, name: "Decisions 6–25" }),
    ).toBeVisible();
  });

  test("shows the full chart on opening in short portrait and keeps the caveats reachable", async ({
    page,
  }) => {
    await page.evaluate(storeTrendTally, {
      keyPrefix: DISCARD_TALLY_KEY_PREFIX,
      tally: trendTallyOf(LONG_HISTORY_DECISIONS),
    });
    await applyViewportSize(page, {
      ...phonePortraitViewport,
      height: SHORT_PORTRAIT_HEIGHT,
    });
    await page.getByRole("button", { name: "Quality trend" }).click();

    await expect(
      page.getByRole("group", {
        name: "Decision quality over time trend chart",
      }),
    ).toBeInViewport({ ratio: 1 });

    const dialog = page.getByRole("region", {
      exact: true,
      name: "Decision quality over time",
    });
    const caveats = dialog.getByText(/history can span table versions/u);
    await expect(caveats).toBeHidden();
    await expect(
      dialog.getByText("The chart shows the latest 100 of 120 decisions."),
    ).toBeInViewport({ ratio: 1 });
    await dialog.getByText("About these figures", { exact: true }).click();
    await expect(caveats).toBeVisible();
  });

  test("restores marker focus only after keyboard close", async ({ page }) => {
    await page.getByRole("button", { name: "Quality trend" }).click();

    const marker = page.getByRole("button", { name: /^Decision #2,/u });
    const close = page.getByRole("button", { name: "Close decision details" });
    await page.locator("rect[data-decision-ordinal='2']").click();
    await close.click();
    await expect(close).toBeHidden();
    await expect(marker).not.toBeFocused();

    await marker.press("Enter");
    await close.press("Enter");
    await expect(close).toBeHidden();
    await expect(marker).toBeFocused();
    await expect(marker).toHaveCSS("outline-style", "solid");
  });

  test("fits the entire capped trend in a phone-width line without markers", async ({
    page,
  }) => {
    await page.evaluate(storeTrendTally, {
      keyPrefix: DISCARD_TALLY_KEY_PREFIX,
      tally: trendTallyOf(CAPPED_HISTORY_DECISIONS),
    });
    await applyViewportSize(page, phonePortraitViewport);
    await page.getByRole("button", { name: "Quality trend" }).click();
    await page.getByRole("combobox", { name: "Range" }).selectOption("all");

    const chart = page.getByRole("group", { name: /trend chart/u });
    await expect(chart).toHaveAccessibleDescription(
      /^Trend chart with 10000 decisions/u,
    );
    await expect(chart).toBeInViewport({ ratio: 1 });
    await expect(chart.locator("circle, [data-decision-recency]")).toHaveCount(
      0,
    );
    await expect(chart.getByText("#1", { exact: true })).toBeVisible();
    await expect(chart.getByText("#10000", { exact: true })).toBeVisible();
    await expect
      .poll(() =>
        chart.evaluate((svg) => {
          const data = svg.querySelector("path")?.getAttribute("d");
          const { left, right, width } = svg.getBoundingClientRect();
          const vertices = data?.match(/[ML]/gu)?.length ?? 0;
          return (
            left >= 0 &&
            right <= window.innerWidth &&
            vertices > 1 &&
            vertices <= width
          );
        }),
      )
      .toBe(true);
  });

  test("switches between period views and updates view", async ({ page }) => {
    await page.getByRole("button", { name: "Quality trend" }).click();

    await selectTrendRadio(page, "Day");
    await selectTrendRadio(page, "Week");
    await selectTrendRadio(page, "Month");
    await expect(
      page.getByRole("cell", { exact: true, name: "Aug 2026" }),
    ).toBeVisible();

    await selectTrendRadio(page, "Rolling 50");
    await expect(
      page.getByRole("cell", { exact: true, name: "Decisions 1–25" }),
    ).toBeVisible();
  });

  test("filters decisions by crib role", async ({ page }) => {
    await page.getByRole("button", { name: "Quality trend" }).click();
    const skipNotice = page.getByText(/^Skipped hands .+ crib role/u);
    await expect(skipNotice).toBeHidden();

    await selectTrendRadio(page, "Dealer");
    await expect(skipNotice).toBeVisible();
    await expect(
      page.getByRole("cell", { exact: true, name: "13" }),
    ).toBeVisible();

    await selectTrendRadio(page, "Pone");
    await expect(skipNotice).toBeVisible();
    await expect(
      page.getByRole("cell", { exact: true, name: "12" }),
    ).toBeVisible();

    await selectTrendRadio(page, "All roles", "All");
    await expect(skipNotice).toBeHidden();
  });

  /*
   * The PR that restyled this dialog measured these groups wrapping to two
   * and four rows at a 28px root font and claimed every chip stays reachable
   * anyway, which is the difference between this dialog and the mistake
   * queue -- there, a group escaped the viewport. Nothing held that claim
   * open, so a future spacing change could push a chip off screen with the
   * gate still green.
   */
  test("keeps the trend filters reachable at a large device font", async ({
    page,
  }) => {
    await applyViewportSize(page, phonePortraitViewport);
    await page.getByRole("button", { name: "Quality trend" }).click();
    await page.addStyleTag({ content: LARGE_ROOT_FONT });

    await expectChipsFullyVisible(
      page.getByRole("group", { name: "Granularity" }),
      GRANULARITY_CHIP_COUNT,
    );
    await expectChipsFullyVisible(
      page.getByRole("group", { name: "Crib role" }),
      CRIB_ROLE_CHIP_COUNT,
    );
    const range = page.getByRole("combobox", { name: "Range" });
    const modalBody = page
      .getByRole("region", { name: "Decision quality over time" })
      .locator("..");
    const rangeBounds = await requireBoundingBox(range);
    const bodyBounds = await requireBoundingBox(modalBody);
    expect(rangeBounds.x).toBeGreaterThanOrEqual(bodyBounds.x);
    expect(rightEdge(rangeBounds)).toBeLessThanOrEqual(rightEdge(bodyBounds));
    await range.scrollIntoViewIfNeeded();
    await expect(range).toBeInViewport({ ratio: 1 });
  });

  test("closes dialog with close button and with Escape key", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Quality trend" }).click();
    const dialogHeading = page.getByRole("heading", {
      name: "Decision quality over time",
    });
    await expect(dialogHeading).toBeVisible();

    await page.getByRole("button", { name: "Close modal" }).click();
    await expect(dialogHeading).toBeHidden();

    await page.getByRole("button", { name: "Quality trend" }).click();
    await expect(dialogHeading).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialogHeading).toBeHidden();
  });
});
