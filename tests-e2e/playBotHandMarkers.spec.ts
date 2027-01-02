import { type Page, expect, test } from "@playwright/test";
import {
  type ShardRowSpec,
  discardTwo,
  encodeShard,
  expectBadgesClearOfIndexes,
  expectNoScrollAtPortrait,
  measureNoScroll,
  openSeededPlayHand,
  playCards,
} from "./playBotHandSetup";
import { PONE } from "../src/game/pegging";
import { eightCardGoRows } from "./playBotHandGoRows";

// The measured policy's largest cost, 20.60 points, makes the widest marker.
const LARGEST_COST = 2060;
const TYPICAL_COST = 63;
const FOCUS_REACH = 3;
// A pixel inside each side of a 24px target, as Firefox snaps to whole pixels.
const PROBE = 22;
const WIDE_PROBE = 28;
const ROUNDING = 2;
const SCREEN_SIZES = [
  { height: 800, rootFont: 16, width: 412 },
  { height: 667, rootFont: 16, width: 375 },
  { height: 640, rootFont: 16, width: 320 },
  { height: 412, rootFont: 16, width: 800 },
  // A large device font on a large screen makes the marker taller than 24px.
  { height: 1080, rootFont: 32, width: 1920 },
];

const costedRows = (costOf: (index: number) => number): ShardRowSpec[] =>
  eightCardGoRows().map((row) => ({
    ...row,
    costs: row.ranks.map((_, index) => costOf(index)),
  }));

const everyPlayCosts = () =>
  costedRows((index) => (index === 0 ? 0 : LARGEST_COST));

const TEN_AMONG_LEADS = 3;
const PHONE_WIDTH = 412;

// Only the card played loses, so three are best.
const leadLosesToThree = () =>
  costedRows((index) => (index === TEN_AMONG_LEADS ? LARGEST_COST : 0));

// Every card level gives the longest lists of ranks.
const everyCardLevel = () => costedRows(() => 0);

// Lists what each marker touches, and whether it can be seen and tapped.
const measureMarkers = (page: Page) =>
  page.getByRole("list", { name: "Pegging history" }).evaluate(
    (list, [reach, edge, wide, rounding]) => {
      const markers = [
        ...list.querySelectorAll<HTMLElement>(
          'button[aria-label$="show in analysis"]',
        ),
      ];
      const others = [
        ...list.querySelectorAll<HTMLElement>("li button, li button > span"),
        ...list.querySelectorAll<HTMLElement>("li > span"),
        list.parentElement?.nextElementSibling as HTMLElement,
      ];
      const overlaps = (one: DOMRect, other: DOMRect) =>
        one.left < other.right &&
        other.left < one.right &&
        one.top < other.bottom &&
        other.top < one.bottom;
      const middle = 0.5;
      return markers.map((marker) => {
        marker.scrollIntoView({ block: "center" });
        const box = marker.getBoundingClientRect();
        const card = marker.previousElementSibling as HTMLElement;
        const cardBox = card.getBoundingClientRect();
        const bounds = list.getBoundingClientRect();
        const center = box.left + box.width * middle;
        return {
          below: box.top >= cardBox.bottom,
          inside:
            box.bottom + reach <= bounds.bottom &&
            box.left - reach >= bounds.left &&
            box.right + reach <= bounds.right &&
            // A tap target past the list's edge makes it scroll down instead.
            list.scrollHeight <= list.clientHeight,
          // The corners of the smallest tap target, which may pass the marker's edge.
          // A pixel of rounding either side.
          narrow:
            box.left >= cardBox.left - rounding * middle &&
            box.right <= cardBox.right + rounding * middle,
          onTarget: [-wide * middle, wide * middle].every((across) =>
            [1, edge].every(
              (down) =>
                document.elementFromPoint(center + across, box.top + down) ===
                marker,
            ),
          ),
          onTop:
            document.elementFromPoint(center, box.top + box.height * middle) ===
            marker,
          touches: others
            .filter((other) => !marker.contains(other))
            .filter((other) => overlaps(box, other.getBoundingClientRect()))
            .map((other) => other.textContent),
        };
      });
    },
    [FOCUS_REACH, PROBE, WIDE_PROBE, ROUNDING] as const,
  );

const expectMarkersClear = async (page: Page) => {
  const measured = await measureMarkers(page);
  for (const marker of measured) {
    expect(marker).toStrictEqual({
      below: true,
      inside: true,
      narrow: true,
      onTarget: true,
      onTop: true,
      touches: [],
    });
  }
};

// The three figures are the same, so each play is told apart by its card.
const expectEachMarkerToOpenItsPlay = async (page: Page) => {
  const cards = await page
    .locator("button[data-marks]")
    .evaluateAll((all) =>
      all.map((each) => each.getAttribute("data-marks") as string),
    );
  expect(cards).toStrictEqual(["10C", "4C", "3C"]);
  await cards.reduce(
    (chain, card) =>
      chain.then(async () => {
        await page.locator(`button[data-marks="${card}"]`).click();
        const opened = page.locator(`details[data-play="${card}"] > summary`);
        await expect(opened).toBeFocused();
        await expect(opened).toBeInViewport();
        await expect(opened).toContainText("lost 20.60");
        await expect(opened.locator("..")).toHaveAttribute("open", "");
      }),
    Promise.resolve(),
  );
};

const playToLastCard = async (
  page: Page,
  viewport: (typeof SCREEN_SIZES)[number],
  rows: ShardRowSpec[],
) => {
  await openSeededPlayHand(page, {
    botSpec: "8C,9C,QC,KC,AH,2H",
    playerSeat: PONE,
    playerSpec: "2C,3C,4C,10C,AD,2D",
    shard: encodeShard(rows),
    starterSpec: "JD",
    viewport,
  });
  await page.addStyleTag({
    content: `html { font-size: ${viewport.rootFont}px; }`,
  });
  await discardTwo(page, ["A of diamonds", "2 of diamonds"]);
  await playCards(page, ["10 of clubs", "4 of clubs", "3 of clubs"]);
  await expect(page.locator("progress + span")).toHaveText("27");
};

for (const viewport of SCREEN_SIZES) {
  test(`loss markers overlap nothing at ${viewport.width}x${viewport.height}, ${viewport.rootFont}px root, and open their play`, async ({
    page,
  }) => {
    await playToLastCard(page, viewport, everyPlayCosts());

    const markers = page.getByRole("button", { name: /show in analysis$/u });
    await expect(markers).toHaveCount(0);

    await playCards(page, ["2 of clubs"]);
    await expect(markers.first()).toBeVisible();
    // Landscape scrolls this long history sideways, where hit testing cannot see.
    if (viewport.height > viewport.width) {
      // The badges need to be on screen, and focus moved to Deal below them.
      await page
        .getByRole("list", { name: "Pegging history" })
        .evaluate((list) => list.scrollIntoView({ block: "center" }));
      await expectBadgesClearOfIndexes(page);
    }
    await expectMarkersClear(page);

    const analysis = page.locator("details", { hasText: "Analysis: " }).first();
    await expect(analysis).not.toHaveAttribute("open");
    await expectEachMarkerToOpenItsPlay(page);
  });

  test(`level markers overlap nothing at ${viewport.width}x${viewport.height}, ${viewport.rootFont}px root`, async ({
    page,
  }) => {
    await playToLastCard(page, viewport, everyCardLevel());
    await playCards(page, ["2 of clubs"]);
    const markers = page.getByRole("button", { name: /level with your play/u });

    await expect(markers).toHaveText(["=2,3,4", "=2,3", "=2"]);
    await expectMarkersClear(page);
    // The widest list of ranks there is, which this hand cannot deal.
    await markers.first().evaluate((marker) => {
      marker.textContent = "=10,Q,K";
    });
    await expectMarkersClear(page);
  });

  test(`a loss naming three best cards fits at ${viewport.width}x${viewport.height}, ${viewport.rootFont}px root`, async ({
    page,
  }) => {
    await playToLastCard(page, viewport, leadLosesToThree());
    await playCards(page, ["2 of clubs"]);
    const markers = page.getByRole("button", { name: /show in analysis$/u });

    // A loss beside two level cards.
    await expect(markers).toHaveText(["\u221220.60best2,3,4", "=2,3", "=2"]);
    await expectMarkersClear(page);
    // Only the larger phone promises no scrolling; none may scroll sideways.
    if (viewport.width === PHONE_WIDTH) {
      await expectNoScrollAtPortrait(page);
    }
    await expect(markers.first().locator("small")).toBeVisible();
    const overflow = await measureNoScroll(page);
    expect(overflow.regionOverflowX).toBe(0);
    // A long history already scrolls sideways in landscape.
    if (viewport.height > viewport.width) {
      expect(overflow.timelineOverflowX).toBe(0);
    }
    // The widest list of ranks there is, which this hand cannot deal.
    await markers
      .first()
      .locator("small")
      .evaluate((best) => {
        (best.lastChild as Node).textContent = "10,Q,K";
      });
    await expectMarkersClear(page);
  });

  test(`a typical loss stays within its card at ${viewport.width}x${viewport.height}, ${viewport.rootFont}px root`, async ({
    page,
  }) => {
    await playToLastCard(
      page,
      viewport,
      costedRows((index) => (index === 0 ? 0 : TYPICAL_COST)),
    );
    await playCards(page, ["2 of clubs"]);
    const markers = page.getByRole("button", { name: /show in analysis$/u });

    await expect(markers.first()).toHaveText("\u22120.63best 2");
    await expectMarkersClear(page);
  });
}
