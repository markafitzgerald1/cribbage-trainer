import { expect, test } from "@playwright/test";
import { Rank } from "../src/game/Card";
import { encodeShard } from "./playBotHandSetup";
import { historyKey } from "../src/game/pegging";

test("a hand played by keyboard keeps its focus and announces both cards", async ({
  page,
}) => {
  // The bot leads its seven, then answers a four with its eight.
  const body = encodeShard([
    {
      history: 0,
      pick: Rank.SEVEN,
      ranks: [Rank.SEVEN, Rank.EIGHT, Rank.NINE, Rank.TEN],
    },
    {
      history: historyKey([Rank.SEVEN, Rank.FOUR]),
      pick: Rank.EIGHT,
      ranks: [Rank.EIGHT, Rank.NINE, Rank.TEN],
    },
  ]);
  await page.route("**/pegging-policy-shards/**", (route) =>
    route.fulfill({ body }),
  );
  const region = page.getByRole("region", { name: "Play a hand" });
  await page.goto("/cribbage-trainer/?play=1");
  await expect(region).toBeVisible();
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await page.getByRole("button", { exact: true, name: "Deal" }).press("Enter");
  const discards = page
    .getByRole("group", { name: "Your deal" })
    .getByRole("button");
  // Already there and empty, so a screen reader hears what fills it.
  await expect(page.getByRole("status")).toHaveText("");
  await discards.first().press("Enter");
  await discards.nth(1).press("Enter");
  await page.getByRole("button", { name: "Discard and cut" }).press("Enter");

  const focused = region.locator("button:focus");
  await expect(focused).toHaveAccessibleName("Play 4 of clubs");
  await expect(page.getByRole("status")).toContainText(
    "Bot played 7 of clubs.",
  );
  await page.keyboard.press("Enter");
  await expect(focused).toHaveAccessibleName("Play 3 of clubs");
  await expect(page.getByRole("status")).toContainText(
    "You played 4 of clubs. Bot played 8 of clubs.",
  );
});
