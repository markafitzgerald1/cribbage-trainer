import { applyViewportSize, requireBoundingBox } from "./layoutMeasurements";
import { encodeShard, measureNoScroll } from "./playBotHandSetup";
import { expect, test } from "@playwright/test";
import { openPlayHandAfter, storeLosses } from "./playLossesSetup";
import { PONE } from "../src/game/pegging";

test("the opening screen shows recent averages and fits a narrow phone", async ({
  page,
}) => {
  await storeLosses(page, [{ discard: 20.6, id: "earlier", pegging: 20.6 }]);
  await applyViewportSize(page, { height: 640, width: 320 });
  await page.goto("/cribbage-trainer/?play=1");

  const recent = page.getByRole("table", { name: "Points lost per hand" });
  await expect(recent).toContainText(/All 1.*20\.60.*20\.60/u);
  expect((await measureNoScroll(page)).regionOverflowX).toBe(0);
  await expect(recent.locator("caption")).toHaveCSS(
    "margin-block-start",
    "0px",
  );
  await expect(page.getByText(/A guide based/u)).toHaveCSS(
    "margin-block-start",
    "0px",
  );
});

const UNRATED_INDEX = 5;
const LARGE_LOSS = 20.6;
for (const viewport of [
  { height: 800, width: 412 },
  { height: 390, width: 844 },
  { height: 568, width: 320 },
]) {
  test(`prior averages fit through discard and pegging at ${viewport.width}`, async ({
    page,
  }) => {
    const earlier = Array.from({ length: 25 }, (_, index) => ({
      discard: 15,
      id: String(index),
      pegging: index === UNRATED_INDEX ? null : LARGE_LOSS,
    }));
    await openPlayHandAfter(page, earlier, {
      botSpec: "KC,KD,KH,KS,4H,8H",
      playerSeat: PONE,
      playerSpec: "QC,7C,3C,QD,AD,2D",
      shard: encodeShard([]),
      starterSpec: "JD",
      viewport,
    });
    const table = page.getByRole("table", { name: "Points lost per hand" });
    const cut = page.getByRole("button", { name: "Discard and cut" });
    const stableCard = page.getByRole("button", {
      name: "Discard Q of clubs",
    });
    await expect(cut).toBeVisible();
    const positions = () =>
      Promise.all([
        requireBoundingBox(stableCard),
        requireBoundingBox(cut),
        requireBoundingBox(table),
      ]);
    const before = await positions();
    const select = async (name: string) => {
      await page.getByRole("button", { name: `Discard ${name}` }).click();
      expect(await positions()).toStrictEqual(before);
    };
    await select("A of diamonds");
    await select("2 of diamonds");
    const checkFit = async (group: string) => {
      await expect(table).toContainText(
        /Last 20.*\(19\srated\).*All 25.*\(24\srated\)/u,
      );
      await expect(table).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("group", { name: group })).toBeInViewport({
        ratio: 1,
      });
      expect(await measureNoScroll(page)).toMatchObject({
        regionOverflowX: 0,
        regionOverflowY: 0,
      });
    };
    await checkFit("Your deal");
    await cut.click();
    await expect(
      page.getByRole("button", { name: "Play Q of clubs" }),
    ).toBeEnabled();
    await checkFit("Your remaining cards");
  });
}
