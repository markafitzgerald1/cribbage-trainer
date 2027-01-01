import type { Meta, StoryObj } from "@storybook/react-vite";
import { PONE, type Seat } from "../game/pegging";
import {
  botHandDeal,
  botShard,
  botShardBytes,
  lossShard,
} from "../game/botHand.test.common";
import { expect, fn, spyOn, userEvent, within } from "storybook/test";
import { type BotHandDeal } from "../game/botHandDeal";
import { PlayBotHand } from "./PlayBotHand";
import { createElement } from "react";
import { loadTable as loadCribTable } from "../game/expectedCribPointsTableLoader";
import { loadExpectedTables } from "./expectedTables";
import { loadTable as loadPlayTable } from "../game/expectedPlayPointsTableLoader";
import { playLossesKey } from "../ui/playLosses";

const meta = {
  args: {
    deal: fn((): Promise<BotHandDeal> => Promise.resolve(botHandDeal)),
    playerSeat: botHandDeal.playerSeat,
  },
  component: PlayBotHand,
  title: "PlayBotHand",
} satisfies Meta<typeof PlayBotHand>;

export default meta;
type Story = StoryObj<typeof meta>;

async function chooseDiscards(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const clickButton = async (name: string) => {
    await userEvent.click(await canvas.findByRole("button", { name }));
  };
  await clickButton("Deal");
  await clickButton("Discard 2 of hearts");
  await clickButton("Discard 3 of hearts");
  await userEvent.click(canvas.getByRole("radio", { name: "DealOrder" }));
  return canvas;
}

const discardAndCut = (canvas: Awaited<ReturnType<typeof chooseDiscards>>) =>
  userEvent.click(canvas.getByRole("button", { name: "Discard and cut" }));

const cutAfterDiscards = async (canvasElement: HTMLElement) => {
  const canvas = await chooseDiscards(canvasElement);
  await discardAndCut(canvas);
  return canvas;
};

async function finishPegging(
  canvas: Awaited<ReturnType<typeof chooseDiscards>>,
) {
  const pegAt = async (count: number, card: string) => {
    await canvas.findByText(new RegExp(`^Your play\\. Count ${count}\\.`, "u"));
    await userEvent.click(canvas.getByRole("button", { name: `Play ${card}` }));
  };
  await pegAt(10, "K of hearts");
  await pegAt(25, "6 of hearts");
  await pegAt(9, "K of clubs");
  await pegAt(0, "J of hearts");
}

function scoreSummaryFontSizes(result: HTMLElement) {
  const totalFigure = within(result)
    .getByText(/^You \(dealer\)/u, { selector: "span" })
    .parentElement?.querySelector("strong");
  const breakdownBox = within(result).getByText(/^Your points:/u).parentElement;
  if (!totalFigure || !breakdownBox) {
    throw new Error("Expected score summary figures");
  }
  return [
    parseFloat(getComputedStyle(totalFigure).fontSize),
    parseFloat(getComputedStyle(breakdownBox).fontSize),
  ] as const;
}

async function expectFinishedPegging(
  canvas: Awaited<ReturnType<typeof chooseDiscards>>,
) {
  const result = await canvas.findByRole("region", { name: "Hand complete" });
  const history = canvas.getByRole("list", { name: "Pegging history" });
  const [firstCard, secondCard] = within(history).getAllByRole("listitem");
  if (!firstCard || !secondCard) {
    throw new Error("Expected at least two history items");
  }
  const firstCardBounds = firstCard.getBoundingClientRect();
  const secondCardBounds = secondCard.getBoundingClientRect();

  await expect(firstCardBounds.top).toBeLessThan(secondCardBounds.top);
  await expect(firstCardBounds.left).toBeLessThan(secondCardBounds.left);

  const scored = canvas.getByRole("button", {
    name: "6 of hearts: You 31 for 2",
  });
  await userEvent.click(scored);

  await expect(scored).toHaveAttribute("aria-pressed", "true");
  await expect(canvas.getByText("Starter (cut)")).toBeVisible();
  await expect(canvas.getByText("You 31 for 2")).toBeVisible();
  await expect(result).toHaveTextContent(
    /^Hand completeYou \(dealer\): \d+\.Bot \(pone\): \d+\.Your points: Pegging 3, Hand \d+, Crib \d+(?:, Heels 2)?\.Bot points: Pegging 1, Hand \d+\./u,
  );
  await expect(result).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u);

  const [totalSize, breakdownSize] = scoreSummaryFontSizes(result);

  await expect(totalSize).toBeGreaterThan(breakdownSize);

  await userEvent.click(canvas.getByText(/^Dealer crib/u));

  await expect(canvas.getByText(/^Dealer crib/u).parentElement).toHaveAttribute(
    "open",
  );
}

export const WholeHand: Story = {
  args: { lookupShard: fn(() => botShard), reportEvent: fn() },
  decorators: [
    (Story) =>
      createElement(
        "div",
        { style: { colorScheme: "dark" } },
        createElement(Story),
      ),
  ],
  play: async ({ args, canvasElement }) => {
    const dealButton = within(canvasElement).getByRole("button", {
      name: "Deal",
    });

    await expect(dealButton).toHaveStyle({
      backgroundColor: "rgb(25, 117, 54)",
      borderColor: "rgb(114, 213, 114)",
    });

    const canvas = await chooseDiscards(canvasElement);
    const selected = canvas.getByRole("button", {
      name: "Discard 2 of hearts",
      pressed: true,
    });
    const unselected = canvas.getByRole("button", {
      name: "Discard K of clubs",
      pressed: false,
    });

    await expect(selected).toHaveStyle({
      backgroundColor: "rgb(171, 171, 171)",
      borderColor: "rgb(97, 97, 97)",
      color: "rgb(92, 92, 92)",
    });
    await expect(unselected).toHaveStyle({
      backgroundColor: "rgb(255, 255, 255)",
    });

    await discardAndCut(canvas);

    await expect(
      canvasElement.querySelector("progress")?.nextElementSibling,
    ).toHaveTextContent("10");

    await finishPegging(canvas);

    await expect(canvas.getByRole("button", { name: "Deal" })).toHaveFocus();

    await expectFinishedPegging(canvas);

    await expect(args.reportEvent).toHaveBeenCalledTimes(5);
    await expect(args.reportEvent).toHaveBeenNthCalledWith(
      4,
      "play_hand_completed",
      expect.objectContaining({ botPeggingPoints: 1, playerPeggingPoints: 3 }),
    );
    await expect(args.reportEvent).toHaveBeenLastCalledWith(
      "play_count_tapped",
      expect.objectContaining({ seat: "dealer" }),
    );

    canvas.getByRole("button", { name: "Deal" }).focus();
    await userEvent.keyboard("{Enter}");

    await expect(
      await canvas.findByRole("button", {
        name: "Discard K of clubs",
        pressed: false,
      }),
    ).toHaveFocus();
    await expect(
      canvas.queryByRole("region", { name: "Hand complete" }),
    ).not.toBeInTheDocument();
    await expect(args.reportEvent).toHaveBeenCalledTimes(6);
  },
};

export const RetryPolicy: Story = {
  beforeEach: () => {
    const originalFetch = window.fetch.bind(window);
    let failFirstRequest = true;
    const policyFetch = spyOn(window, "fetch").mockImplementation(
      async (input, init) => {
        if (
          typeof input !== "string" ||
          !input.endsWith("/pone/5_5_9_Q.bin.gz")
        ) {
          return originalFetch(input, init);
        }
        if (failFirstRequest) {
          failFirstRequest = false;
          throw new TypeError("Policy request failed");
        }
        const stream = new Blob([botShardBytes])
          .stream()
          .pipeThrough(new CompressionStream("gzip"));
        return new Response(stream);
      },
    );
    return () => {
      policyFetch.mockRestore();
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = await cutAfterDiscards(canvasElement);

    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      /pegging policy is unavailable/u,
    );
    await expect(canvas.queryByRole("button", { name: /^Play /u })).toBeNull();

    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));

    await expect(
      await canvas.findByText(/^Your play\. Count 10\./u),
    ).toBeVisible();
  },
};

export const AveragesBeforeAndAfterADeal: Story = {
  args: { lookupShard: fn(() => botShard) },
  beforeEach: async () => {
    await loadExpectedTables(loadCribTable, loadPlayTable);
    localStorage.setItem(
      playLossesKey,
      JSON.stringify({
        items: [{ discard: 1, id: "earlier", pegging: 0.5 }],
        version: 1,
      }),
    );
    return () => localStorage.removeItem(playLossesKey);
  },
  play: async ({ canvas, canvasElement }) => {
    const averages = () =>
      canvas.getByRole("table", { name: "Points lost per hand (a guide)" });

    await expect(averages()).toHaveTextContent("All 1");

    await finishPegging(await cutAfterDiscards(canvasElement));
    await canvas.findByText("All 2");

    await expect(averages()).toHaveTextContent(/0\.50 points \(1 rated\)/u);

    await userEvent.click(canvas.getByText(/^Analysis: /u));

    await expect(canvas.getAllByRole("table")).toHaveLength(1);
  },
};

export const MarksALostPlay: Story = {
  args: {
    lookupShard: fn((seat: Seat) =>
      seat === PONE ? botShard : lossShard([0, 0, 75], [0, 0]),
    ),
  },
  play: async ({ canvas, canvasElement }) => {
    await finishPegging(await cutAfterDiscards(canvasElement));
    const marker = await canvas.findByRole("button", {
      name: "Lost 0.75 points playing K of hearts, the best was 6 or J: show in analysis",
    });

    await expect(marker).toHaveTextContent("−0.75best 6,J");
    await expect(
      canvas.getAllByRole("button", { name: /^Lost .*show in analysis$/u }),
    ).toStrictEqual([marker]);
    // The club king was one of two equally good cards.
    await expect(
      canvas.getByRole("button", {
        name: "J was level with your play of K of clubs: show in analysis",
      }),
    ).toHaveTextContent("=J");
    await expect(marker.getBoundingClientRect().top).toBeGreaterThan(
      (marker.previousElementSibling as Element).getBoundingClientRect().bottom,
    );

    await userEvent.click(marker);
    const row = canvasElement.querySelector('details[data-play="KH"]');

    await expect(row).toHaveAttribute("open");
    await expect(row?.querySelector("summary")).toHaveFocus();
    await expect(row?.querySelector("summary")).toHaveTextContent(
      /lost 0\.75/iu,
    );
  },
};

export const PoneOpeningLead: Story = {
  args: {
    deal: fn(() => Promise.resolve({ ...botHandDeal, playerSeat: PONE })),
    lookupShard: fn(() => botShard),
    playerSeat: PONE,
  },
  play: async ({ canvas, canvasElement }) => {
    await cutAfterDiscards(canvasElement);

    await expect(canvas.getByText("Count 0")).toBeVisible();
    await expect(
      canvas.getByText("Starter (cut)").parentElement?.parentElement,
    ).toHaveTextContent(/^Starter \(cut\)/u);
    await expect(
      within(
        canvas.getByRole("list", { name: "Pegging history" }),
      ).queryAllByRole("listitem"),
    ).toStrictEqual([]);
  },
};
