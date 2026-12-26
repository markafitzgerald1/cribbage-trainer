import type { Page } from "@playwright/test";
import { openSeededPlayHand } from "./playBotHandSetup";

export const LOSSES_KEY = "playLosses/cribbage-trainer";

interface EarlierHand {
  readonly discard: number;
  readonly id: string;
  readonly pegging: number | null;
}

export const storeLosses = (page: Page, earlier: readonly EarlierHand[]) =>
  page.addInitScript(
    ({ items, key }) => {
      localStorage.setItem(key, JSON.stringify({ items, version: 1 }));
    },
    { items: earlier, key: LOSSES_KEY },
  );

// Opens a hand in a browser that already holds the losses of earlier ones.
export const openPlayHandAfter = async (
  page: Page,
  earlier: readonly EarlierHand[],
  options: Parameters<typeof openSeededPlayHand>[1],
) => {
  await storeLosses(page, earlier);
  await openSeededPlayHand(page, options);
};
