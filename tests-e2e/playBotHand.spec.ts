import { type Page, expect, test } from "@playwright/test";

const trainerPath = "/cribbage-trainer/";
const seed = "play-entry";
const playPath = `${trainerPath}?seed=${seed}&play=1`;
const dealButton = (page: Page) =>
  page.getByRole("button", { exact: true, name: "Deal" });
const playScreen = (page: Page) =>
  page.getByRole("region", { name: "Play a hand" });
const trainerHeading = (page: Page) =>
  page.getByRole("heading", { name: "Cribbage Trainer" });
const selectDiscards = async (page: Page) => {
  const cards = page
    .getByRole("group", { name: "Your deal" })
    .getByRole("button");
  await cards.first().click();
  await cards.nth(1).click();
  await page.getByRole("button", { name: "Discard and cut" }).click();
};

const PLAY_CHUNK = /\/assets\/PlayBotHand-[^/]+\.js$/u;
const SHARD_PATH = /\/pegging-policy-shards\//u;
const SHARD_REQUESTS_WITH_RETRY = 2;

// CPS1 opening row for 7_8_9_T, with all policy mass on seven.
const OPENING_SHARD = Buffer.from(
  "43505331010000000000000000000000060708090401e803000000000000",
  "hex",
);

const watchPlayRequests = (page: Page) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (PLAY_CHUNK.test(url) || SHARD_PATH.test(url)) {
      requests.push(url);
    }
  });
  return requests;
};

test("the default trainer has no play entry, chunk or shard requests", async ({
  page,
}) => {
  const requests = watchPlayRequests(page);

  await page.goto(`${trainerPath}?seed=${seed}&analysis-sort=play`);
  await dealButton(page).click();

  await expect(trainerHeading(page)).toBeVisible();
  await expect(page).toHaveURL(/[?&]analysis-sort=play(?:&|$)/u);
  await expect(playScreen(page)).toHaveCount(0);
  await expect(page.getByText("Play a hand", { exact: true })).toHaveCount(0);
  expect(requests).toStrictEqual([]);
});

test("the trainer remains reachable after the play chunk fails", async ({
  page,
}) => {
  const requests = watchPlayRequests(page);
  await page.route(PLAY_CHUNK, (route) => route.abort());
  await page.goto(playPath);

  await expect(page.getByRole("alert")).toHaveText("Play is unavailable.");
  expect(requests.some((url) => PLAY_CHUNK.test(url))).toBe(true);
  await page.getByRole("button", { name: "Back to trainer" }).press("Enter");
  await expect(trainerHeading(page)).toBeFocused();
  await expect(page).toHaveURL(/[?&]seed=play-entry(?:&|$)/u);
  await expect(page).not.toHaveURL(/[?&]play=/u);
});

const openReloadedPlayScreen = async (page: Page) => {
  await page.goto(playPath);
  await expect(playScreen(page)).toBeVisible();
  await expect(page).toHaveURL(/[?&]hand=/u);
  await expect(page).toHaveURL(/[?&]play=1(?:&|$)/u);
  await page.reload();
  await expect(playScreen(page)).toBeVisible();
};

test("the URL flag survives normalization and reload, then a failed shard can be retried", async ({
  page,
}) => {
  const requests = watchPlayRequests(page);
  let failFirstRequest = true;
  await page.route("**/pegging-policy-shards/**/*.bin.gz", async (route) => {
    if (failFirstRequest) {
      failFirstRequest = false;
      await route.fulfill({ status: 503 });
      return;
    }
    await route.fulfill({ body: OPENING_SHARD });
  });

  await openReloadedPlayScreen(page);
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await dealButton(page).press("Enter");
  await expect(
    page.getByRole("button", { name: "Discard A of clubs" }),
  ).toBeFocused();
  expect(requests.some((url) => PLAY_CHUNK.test(url))).toBe(true);
  expect(requests.some((url) => SHARD_PATH.test(url))).toBe(false);

  await selectDiscards(page);
  await expect(page.getByRole("alert")).toHaveText(
    "Bot pegging policy is unavailable.",
  );
  const retry = page.getByRole("button", { name: "Try again" });
  await retry.click();
  await expect(page.getByText(/^Your play\. Count /u)).toBeVisible();
  const shardRequests = requests.filter((url) => SHARD_PATH.test(url));
  expect(shardRequests).toHaveLength(SHARD_REQUESTS_WITH_RETRY);
  expect(shardRequests.at(0)).toMatch(/\/pone\/7_8_9_T\.bin\.gz$/u);
  expect(shardRequests.at(1)).toBe(shardRequests.at(0));
});

const trainerDeal = (page: Page) => {
  const params = new URL(page.url()).searchParams;
  return [params.get("hand"), params.get("role")];
};

test("playing before returning to a seeded trainer preserves its first two deals", async ({
  page,
}) => {
  await page.goto(`${trainerPath}?seed=${seed}`);
  await expect(page).toHaveURL(/[?&]hand=/u);
  const first = trainerDeal(page);
  await dealButton(page).click();
  await expect.poll(() => trainerDeal(page)).not.toEqual(first);
  const second = trainerDeal(page);

  await page.goto(playPath);
  await dealButton(page).click();
  await expect(page.getByRole("group", { name: "Your deal" })).toBeVisible();
  await page.getByRole("button", { name: "Back to trainer" }).press("Enter");
  await expect(trainerHeading(page)).toBeFocused();
  expect(trainerDeal(page)).toEqual(first);

  await dealButton(page).click();
  await expect.poll(() => trainerDeal(page)).toEqual(second);
});
