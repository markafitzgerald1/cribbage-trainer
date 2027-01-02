import { DEALER, type Seat } from "../src/game/pegging";
import { DECK, Rank, parseHand, serializeCard } from "../src/game/Card";
import { type Locator, type Page, expect } from "@playwright/test";
import { applyViewportSize, requireBoundingBox } from "./layoutMeasurements";

const HEADER_BYTES = 8;
const HISTORY_BYTES = 8;
const RANK_SLOTS = 4;
const ROW_META_BYTES = 2;
const COUNT_BYTES = 2;
const POLICY_TOTAL = 1000;
const WORD = 4_294_967_296;
const BYTE = 256;
const ROLE_DRAW_DEALER = 0.1;
const ROLE_DRAW_PONE = 0.6;
const DRAW_CENTER = 0.5;
const MAX_GO_WIDTH = 48;
const MAX_GO_HEIGHT = 24;
const MAX_RESET_WIDTH = 14;
const UNSET_X = -1;
const HALF = 2;
// WCAG 2.5.8 asks for 24 CSS pixels; the whole card is the target.
const MIN_TARGET = 24;
const HALVES = 2;
const MAGIC_HEADER = Array.from("CPS", (letter) => letter.charCodeAt(0));

export interface ShardRowSpec {
  // In hundredths of a point; given for every row or for none.
  readonly costs?: readonly number[];
  readonly history: number;
  readonly pick: Rank;
  readonly ranks: readonly Rank[];
}

function writeShardHistories(
  view: DataView,
  sorted: readonly ShardRowSpec[],
): number {
  let previous = 0;
  let offset = HEADER_BYTES;
  for (const row of sorted) {
    const delta = row.history - previous;
    view.setUint32(offset, delta % WORD, true);
    view.setUint32(offset + RANK_SLOTS, Math.floor(delta / WORD), true);
    previous = row.history;
    offset += HISTORY_BYTES;
  }
  return offset;
}

function writeShardRanksAndCounts(
  view: DataView,
  sorted: readonly ShardRowSpec[],
  startOffset: number,
) {
  let offset = startOffset;
  for (const row of sorted) {
    for (let slot = 0; slot < row.ranks.length; slot += 1) {
      view.setUint8(offset + slot, row.ranks.at(slot) as number);
    }
    offset += RANK_SLOTS;
  }
  for (const row of sorted) {
    view.setUint8(offset, row.ranks.length);
    offset += 1;
  }
  for (let index = 0; index < sorted.length; index += 1) {
    view.setUint8(offset, 1);
    offset += 1;
  }
  for (const row of sorted) {
    for (const rank of row.ranks) {
      const count = rank === row.pick ? POLICY_TOTAL : 0;
      view.setUint8(offset, count % BYTE);
      view.setUint8(offset + 1, Math.floor(count / BYTE));
      offset += COUNT_BYTES;
    }
  }
}

export function encodeShard(rows: readonly ShardRowSpec[]): Buffer {
  const sorted = [...rows].sort((left, right) => left.history - right.history);
  const rankCount = sorted.reduce((sum, row) => sum + row.ranks.length, 0);
  const totalBytes =
    HEADER_BYTES +
    sorted.length * (HISTORY_BYTES + RANK_SLOTS + ROW_META_BYTES) +
    rankCount * COUNT_BYTES;
  const costs = sorted.flatMap((row) => row.costs ?? []);
  const bytes = new Uint8Array(totalBytes + costs.length * COUNT_BYTES);
  bytes.set(
    [(costs.length > 0 ? "2" : "1").charCodeAt(0)],
    MAGIC_HEADER.length,
  );
  for (let index = 0; index < MAGIC_HEADER.length; index += 1) {
    bytes.set([MAGIC_HEADER.at(index) as number], index);
  }
  const view = new DataView(bytes.buffer);
  view.setUint32(RANK_SLOTS, sorted.length, true);
  costs.forEach((cost, index) => {
    view.setUint16(totalBytes + index * COUNT_BYTES, cost, true);
  });
  const rowsStart = writeShardHistories(view, sorted);
  writeShardRanksAndCounts(view, sorted, rowsStart);
  return Buffer.from(bytes);
}

export function dealDrawsFor({
  botSpec,
  playerSeat,
  playerSpec,
  starterSpec,
}: {
  readonly botSpec: string;
  readonly playerSeat: Seat;
  readonly playerSpec: string;
  readonly starterSpec: string;
}): number[] {
  const draws = [playerSeat === DEALER ? ROLE_DRAW_DEALER : ROLE_DRAW_PONE];
  const deck = [...DECK];
  const take = (targetKey: string) => {
    const index = deck.findIndex((card) => serializeCard(card) === targetKey);
    draws.push((index + DRAW_CENTER) / deck.length);
    deck.splice(index, 1);
  };
  for (const card of [...parseHand(playerSpec), ...parseHand(botSpec)]) {
    take(serializeCard(card));
  }
  const starterIndex = deck.findIndex(
    (card) => serializeCard(card) === starterSpec,
  );
  draws.push((starterIndex + DRAW_CENTER) / deck.length);
  return draws;
}

export const installSeededDraws = (page: Page, draws: readonly number[]) =>
  page.evaluate((values) => {
    let cursor = 0;
    Math.random = () => {
      const value = values.at(cursor) ?? 0;
      cursor += 1;
      return value;
    };
  }, draws);

export const discardTwo = async (
  page: Page,
  names: readonly [string, string],
) => {
  await page.getByRole("button", { name: `Discard ${names[0]}` }).click();
  await page.getByRole("button", { name: `Discard ${names[1]}` }).click();
  await page.getByRole("button", { name: "Discard and cut" }).click();
};

export const playCards = (page: Page, cardNames: readonly string[]) =>
  cardNames.reduce(
    (chain, cardName) =>
      chain.then(() =>
        page.getByRole("button", { name: `Play ${cardName}` }).click(),
      ),
    Promise.resolve(),
  );

export const measureNoScroll = (page: Page) =>
  page.evaluate((missing) => {
    const region = document.querySelector('section[aria-label="Play a hand"]');
    const timeline = document.querySelector('[aria-label="Pegging history"]');
    const doc = document.documentElement;
    return {
      docOverflowY: doc.scrollHeight - doc.clientHeight,
      regionOverflowX: region
        ? region.scrollWidth - region.clientWidth
        : missing,
      regionOverflowY: region
        ? region.scrollHeight - region.clientHeight
        : missing,
      timelineOverflowX: timeline
        ? timeline.scrollWidth - timeline.clientWidth
        : missing,
    };
  }, UNSET_X);

export const expectNoScrollAtPortrait = async (page: Page) => {
  const measured = await measureNoScroll(page);
  expect(measured).toStrictEqual({
    docOverflowY: 0,
    regionOverflowX: 0,
    regionOverflowY: 0,
    timelineOverflowX: 0,
  });
};

// Opened and closed again by keyboard, so the fit checks that follow see it closed.
export const expectScoreRowOpens = async (page: Page) => {
  const row = page.locator("details", { hasText: "Dealer crib" });
  const summary = row.locator("summary");
  const parts = row.getByRole("listitem");
  await summary.press("Enter");
  await expect(parts.first()).toBeVisible();
  await summary.press("Enter");
  await expect(parts.first()).toBeHidden();
};

const verticalCenter = (box: { readonly height: number; readonly y: number }) =>
  box.y + box.height / HALF;

export const expectSortBesideSeat = async (page: Page) => {
  const seat = await requireBoundingBox(page.getByText(/^You are the /u));
  const sort = await requireBoundingBox(
    page.getByRole("group", { name: "Sort" }),
  );
  expect(verticalCenter(sort)).toBeGreaterThan(seat.y);
  expect(verticalCenter(sort)).toBeLessThan(seat.y + seat.height);
};

const NORMAL_TEXT = 1;
const SLIGHTLY_LARGER_TEXT = 1.1;
const LARGER_TEXT = 1.3;
const MUCH_LARGER_TEXT = 1.6;
const DOUBLE_TEXT = 2;
// Android's text zoom scales font sizes, so this scales the panel's the same way.
const TEXT_ZOOMS = [
  NORMAL_TEXT,
  SLIGHTLY_LARGER_TEXT,
  LARGER_TEXT,
  MUCH_LARGER_TEXT,
  DOUBLE_TEXT,
];

// A wrapped row must keep the space above and below it that a short one has.
const MIN_ROW_SPACE = 3;

// Lists split pairs, crowded rows and any sideways overflow, at every zoom.
const findLayoutFaults = (
  panel: HTMLElement,
  { space, zooms }: { space: number; zooms: readonly number[] },
) => {
  const range = document.createRange();
  const glyphsOf = (row: Element) => {
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode() !== null) {
      nodes.push(walker.currentNode as Text);
    }
    return nodes.flatMap((node) =>
      [...node.data].map((letter, offset) => {
        range.setStart(node, offset);
        range.setEnd(node, offset + 1);
        const box = range.getBoundingClientRect();
        return { letter, top: Math.round(box.top) };
      }),
    );
  };
  const splitRows = ":scope > ul > li, :scope > div > div";
  const splitAt = (zoom: number) =>
    [...panel.querySelectorAll(splitRows)].flatMap((row) => {
      const glyphs = glyphsOf(row);
      const text = glyphs.map(({ letter }) => letter).join("");
      return [...text.matchAll(/(?:for|Pegging|Hand|Crib|Heels) \d+/gu)]
        .filter((match) => {
          const tops = glyphs
            .slice(match.index, match.index + match[0].length)
            .filter(({ letter }) => letter !== " ")
            .map(({ top }) => top);
          return new Set(tops).size > 1;
        })
        .map(([pair]) => `${pair} at text zoom ${zoom}`);
    });
  const crowdedAt = (zoom: number) =>
    [...panel.querySelectorAll(":not(details *) > summary")].flatMap((row) => {
      range.selectNodeContents(row);
      const inner = range.getBoundingClientRect();
      const outer = row.getBoundingClientRect();
      const least = Math.min(
        inner.top - outer.top,
        outer.bottom - inner.bottom,
      );
      return least < space
        ? [`${Math.round(least)}px around a row at text zoom ${zoom}`]
        : [];
    });
  const faults = zooms.flatMap((zoom) => {
    panel.style.fontSize = `${zoom}em`;
    const overflows = panel.scrollWidth > panel.clientWidth;
    return [
      ...splitAt(zoom),
      ...crowdedAt(zoom),
      ...(overflows ? [`sideways overflow at text zoom ${zoom}`] : []),
    ];
  });
  panel.style.fontSize = "";
  return faults;
};

// Each outline reaches this far past its card on every side.
const OUTLINE_REACH = 4;
const OUTLINES_APART = OUTLINE_REACH + OUTLINE_REACH;
const KEY_ZOOMS = [NORMAL_TEXT, SLIGHTLY_LARGER_TEXT];

// Lists a tall sample, a wrapped key and rows close enough for outlines to meet.
const findKeyFaults = (
  panel: HTMLElement,
  { apart, zooms }: { apart: number; zooms: readonly number[] },
) => {
  const row = panel.querySelector("details") as HTMLDetailsElement;
  row.open = true;
  const faults = zooms.flatMap((zoom) => {
    panel.style.fontSize = `${zoom}em`;
    const key = row.querySelector("p") as HTMLElement;
    const sample = (key.firstElementChild as Element).getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(key.lastChild as ChildNode);
    const words = range.getBoundingClientRect();
    const rows = [...row.querySelectorAll("li")].map((item) =>
      item.getBoundingClientRect(),
    );
    const tight = rows
      .slice(1)
      .some(
        (box, index) => box.top - (rows.at(index) as DOMRect).bottom < apart,
      );
    return [
      ...(sample.bottom > words.bottom ? ["low sample"] : []),
      ...(words.height > sample.height + sample.height ? ["wrapped key"] : []),
      ...(tight ? ["outlines meet"] : []),
    ].map((fault) => `${fault} at text zoom ${zoom}`);
  });
  panel.style.fontSize = "";
  row.open = false;
  return faults;
};

export const reviewRow = (page: Page) =>
  page.locator("details", { hasText: "Analysis: " });

export interface ReviewText {
  readonly closed: RegExp;
  readonly open: string;
}

export const expectHandCompleteLayout = async (
  page: Page,
  { closed }: ReviewText,
) => {
  // The longest closed text has to be there before the fit is measured.
  await expect(reviewRow(page).locator("> summary")).toHaveText(closed);
  await expectSortBesideSeat(page);
  const panel = page.getByRole("region", { name: "Hand complete" });
  const limits = { space: MIN_ROW_SPACE, zooms: TEXT_ZOOMS };
  expect(await panel.evaluate(findLayoutFaults, limits)).toStrictEqual([]);
  const key = { apart: OUTLINES_APART, zooms: KEY_ZOOMS };
  expect(await panel.evaluate(findKeyFaults, key)).toStrictEqual([]);
  await expectScoreRowOpens(page);
};

interface Box {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
}

interface MeasuredItem {
  readonly badgeBox: Box | null;
  readonly box: Box;
  readonly text: string;
}

const expectItemsInOrder = (
  measured: readonly MeasuredItem[],
  youTop: number,
) => {
  let previousCardX = UNSET_X;
  const cardRight = { Bot: UNSET_X, You: UNSET_X };
  for (const { badgeBox, box, text } of measured) {
    if (text.includes("played ")) {
      expect(box.x).toBeGreaterThan(previousCardX);
      previousCardX = box.x;
      cardRight[text.startsWith("Bot") ? "Bot" : "You"] = box.x + box.width;
      expect(verticalCenter(box) < youTop).toBe(text.startsWith("Bot played "));
    } else if (badgeBox === null) {
      expect(box.width).toBeLessThan(MAX_RESET_WIDTH);
    } else {
      expect(badgeBox.x).toBeGreaterThanOrEqual(
        cardRight[text.startsWith("Bot") ? "Bot" : "You"],
      );
      expect(badgeBox.width).toBeLessThan(MAX_GO_WIDTH);
      expect(badgeBox.height).toBeLessThan(MAX_GO_HEIGHT);
      expect(verticalCenter(badgeBox) < youTop).toBe(
        text.startsWith("Bot said "),
      );
    }
  }
};

export const expectPlayTableOrder = async (page: Page) => {
  const history = page.getByRole("list", { name: "Pegging history" });
  const labels = history.locator("..").locator("> div").nth(1);
  await expect(labels).toHaveAttribute("aria-hidden", "true");
  const botLabel = await requireBoundingBox(labels.locator("span").nth(0));
  const youLabel = await requireBoundingBox(labels.locator("span").nth(1));
  expect(botLabel.y).toBeLessThan(youLabel.y);

  const items = history.getByRole("listitem");
  const count = await items.count();
  expect(count).toBeGreaterThan(0);
  const measured = await Promise.all(
    Array.from({ length: count }, async (_, index) => {
      const item = items.nth(index);
      const text = (await item.textContent()) ?? "";
      const box = await requireBoundingBox(item);
      const badgeBox = text.includes("said go")
        ? await requireBoundingBox(item.locator("span").nth(1))
        : null;
      return { badgeBox, box, text };
    }),
  );

  expectItemsInOrder(measured, youLabel.y);
};

/*
 * A badge may not cover any index, and the uncovered part of its card must
 * still be a usable target. Hit testing is what sees neighbors overlapping.
 */
export const expectBadgesClearOfIndexes = async (page: Page) => {
  const measured = await page
    .getByRole("list", { name: "Pegging history" })
    .evaluate((list, halves) => {
      const overlaps = (one: DOMRect, other: DOMRect) =>
        one.left < other.right &&
        other.left < one.right &&
        one.top < other.bottom &&
        other.top < one.bottom;
      // The rank and suit glyphs are the leaves of each card's label.
      const indexes = [
        ...list.querySelectorAll("li div > span:first-child, li div svg"),
      ].map((glyph) => glyph.getBoundingClientRect());
      return [...list.querySelectorAll("button:has(> span)")].map((card) => {
        const badge = card.lastElementChild as HTMLElement;
        const box = badge.getBoundingClientRect();
        const { height, left, top } = card.getBoundingClientRect();
        let width = 0;
        while (
          document
            .elementFromPoint(left + width + 1, top + height / halves)
            ?.closest("button") === card
        ) {
          width += 1;
        }
        return {
          badgeOnTop:
            document
              .elementFromPoint(
                box.left + box.width / halves,
                box.top + box.height / halves,
              )
              ?.closest("button") === card,
          covered: indexes.filter((index) => overlaps(box, index)).length,
          height,
          width,
        };
      });
    }, HALVES);
  expect(measured.length).toBeGreaterThan(0);
  for (const { badgeOnTop, covered, height, width } of measured) {
    expect({ badgeOnTop, covered }).toStrictEqual({
      badgeOnTop: true,
      covered: 0,
    });
    expect(Math.min(height, width)).toBeGreaterThanOrEqual(MIN_TARGET);
  }
};

export const expectPressedBadgeToChange = async (card: Locator) => {
  const badge = () =>
    card
      .locator("> span")
      .evaluate((span) => getComputedStyle(span).backgroundColor);
  const unpressed = await badge();
  await card.press("Enter");
  expect(await badge()).not.toBe(unpressed);
};

export const openSeededPlayHand = async (
  page: Page,
  options: {
    readonly botSpec: string;
    readonly playerSeat: Seat;
    readonly playerSpec: string;
    readonly shard: Buffer;
    readonly starterSpec: string;
    readonly viewport: { readonly height: number; readonly width: number };
  },
) => {
  await page.route("**/pegging-policy-shards/**/*.bin.gz", (route) =>
    route.fulfill({ body: options.shard }),
  );
  await applyViewportSize(page, options.viewport);
  await page.goto("/cribbage-trainer/?play=1");
  await expect(page.getByRole("region", { name: "Play a hand" })).toBeVisible();
  await installSeededDraws(page, dealDrawsFor(options));
  await page.getByRole("button", { exact: true, name: "Deal" }).click();
};

export const expectReviewOpens = async (page: Page, { open }: ReviewText) => {
  const row = reviewRow(page);
  await row.locator("> summary").press("Enter");
  await expect(row.getByText(open)).toBeVisible();
  await expect(
    row.getByText(/^(?:Sub-optimal|Within noise|Optimal)/u),
  ).toBeVisible();
  const rights = await page
    .locator("details:not(details *)")
    .evaluateAll((rows) =>
      rows.map((each) => Math.round(each.getBoundingClientRect().right)),
    );
  expect(new Set(rights).size).toBe(1);
  const { regionOverflowX } = await measureNoScroll(page);
  expect(regionOverflowX).toBe(0);
};
