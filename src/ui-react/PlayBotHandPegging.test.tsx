/* jscpd:ignore-start */
import * as classes from "./PlayBotHand.module.css";
import { DEALER, PONE, historyKey } from "../game/pegging";
import { Rank, parseHand } from "../game/Card";
import {
  botHandDeal,
  botShard,
  policyShardFromRows,
} from "../game/botHand.test.common";
import {
  button,
  click,
  cut,
  cutAtQueen,
  finishDealerPegging,
  mountCustomBotHandDeal,
  mountPlayBotHand,
  mountReportedHand,
  openDeal,
  openDealerPegging,
  scoreLineIsMine,
  scoreLineText,
  scoredCards,
  singlePickRow,
  starterRowText,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, within } from "@testing-library/react";
import type { BotHandDeal } from "../game/botHandDeal";
import type { PolicyShard } from "../game/pegPolicyShard";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

const leadKing = async () => {
  mountPlayBotHand(() => botShard);
  await openDealerPegging();
  click("Play K of hearts");
};

const openPoneHand = async (
  shard: PolicyShard | null,
  cards: Partial<Pick<BotHandDeal, "botKeep" | "playerCards">> = {},
) => {
  mountCustomBotHandDeal(() => shard, {
    ...botHandDeal,
    ...cards,
    playerSeat: PONE,
  });
  await openDeal();
  cut();
  await screen.findByText(/^Your play\. Count 0\./u);
};

describe("play a hand compact pegging table", () => {
  it("shows the running count beside the count bar and pegging scores when scored", async () => {
    using random = cutAtQueen();
    const shard = policyShardFromRows(
      new Map([
        [0, singlePickRow([Rank.FIVE, Rank.NINE, Rank.QUEEN], Rank.QUEEN)],
        [
          historyKey([Rank.QUEEN, Rank.FIVE]),
          singlePickRow([Rank.FIVE, Rank.NINE], Rank.FIVE),
        ],
      ]),
    );
    mountCustomBotHandDeal(() => shard, {
      ...botHandDeal,
      playerCards: parseHand("5H,6H,JH,KC,2H,3H"),
      playerSeat: DEALER,
    });

    await openDeal();
    cut();
    await screen.findByText(/^Your play\. Count 10\./u);

    const progress = document.querySelector("progress");
    const countLabel = progress?.nextElementSibling;

    expect({
      count: countLabel?.textContent,
      countHidden: countLabel?.getAttribute("aria-hidden"),
      progressHidden: progress?.getAttribute("aria-hidden"),
    }).toStrictEqual({
      count: "10",
      countHidden: "true",
      progressHidden: "true",
    });

    click("Play 5 of hearts");
    await screen.findByText(/^Your play\. Count 20\./u);

    expect({
      count: progress?.nextElementSibling?.textContent,
      drawCount: random.mock.calls.length,
      line: scoreLineText(),
      scored: scoredCards(),
    }).toStrictEqual({
      count: "20",
      drawCount: 1,
      line: "Bot 20 for 2 (pair)",
      scored: ["5 of hearts: You 15 for 2", "5 of clubs: Bot 20 for 2 (pair)"],
    });
  });

  it("lets go of a tapped card when the bot's reply scores nothing", async () => {
    using random = cutAtQueen();
    await leadKing();
    const mineAfterMyPlay = scoreLineIsMine();
    click("K of hearts: Count 20");
    const tapped = scoreLineText();
    await screen.findByText(/^Your play\. Count 25\./u);

    expect({
      drawCount: random.mock.calls.length,
      line: scoreLineText(),
      mine: [mineAfterMyPlay, scoreLineIsMine()],
      pressed: button("K of hearts: Count 20").getAttribute("aria-pressed"),
      tapped,
    }).toStrictEqual({
      drawCount: 1,
      line: "Count 25",
      mine: [true, false],
      pressed: "false",
      tapped: "Count 20",
    });
  });

  it.each([
    {
      firstPlay: openDealerPegging,
      playerSeat: DEALER,
      seat: "dealer",
      shard: botShard,
    },
    {
      // With no policy the bot never answers, so the led card stays the latest.
      firstPlay: async () => {
        await openDeal();
        cut();
        click("Play K of hearts");
        await screen.findByRole("alert");
      },
      playerSeat: PONE,
      seat: "pone",
      shard: null,
    },
  ] as const)(
    "reports a count shown to the $seat, not one put away",
    async ({ firstPlay, playerSeat, seat, shard }) => {
      using random = cutAtQueen();
      const reportEvent = mountReportedHand(() => shard, {
        ...botHandDeal,
        playerSeat,
      });
      await firstPlay();
      const card = await screen.findByRole("button", { name: /: Count 10$/u });
      fireEvent.click(card);
      fireEvent.click(card);
      const reports = reportEvent.mock.calls;
      const started = reports.find(([name]) => name === "play_hand_started");

      expect({
        drawCount: random.mock.calls.length,
        taps: reports.filter(([name]) => name === "play_count_tapped"),
      }).toStrictEqual({
        drawCount: 1,
        taps: [["play_count_tapped", { seat, tryId: started?.[1].tryId }]],
      });
    },
  );

  it("shows a tapped card's score until it is tapped again or another card is played", async () => {
    using random = cutAtQueen();
    await leadKing();
    await screen.findByText(/^Your play\. Count 25\./u);

    click("Play 6 of hearts");
    await screen.findByText(/^Your play\. Count 9\./u);
    const afterReply = scoreLineText();
    const card = "6 of hearts: You 31 for 2";
    click("Play K of clubs");
    await screen.findByText(/^Your play\. Count 0\./u);
    const afterGo = scoreLineText();
    click(card);
    const tapped = [scoreLineText(), button(card).getAttribute("aria-pressed")];
    click(card);
    const untapped = [
      scoreLineText(),
      button(card).getAttribute("aria-pressed"),
    ];
    click(card);
    click("Play J of hearts");
    await screen.findByRole("region", { name: "Hand complete" });

    expect({
      afterGo,
      afterReply,
      drawCount: random.mock.calls.length,
      newScore: scoreLineText(),
      tapped,
      untapped,
    }).toStrictEqual({
      afterGo: "Bot go for 1",
      afterReply: "Count 9",
      drawCount: 1,
      newScore: "You last card for 1",
      tapped: ["You 31 for 2", "true"],
      untapped: ["Bot go for 1", "false"],
    });
  });

  it("shows any tapped card's count, scoring or not, until a click elsewhere", async () => {
    using random = cutAtQueen();
    const botRanks = [Rank.ACE, Rank.TWO, Rank.FIVE, Rank.NINE];
    const shard = policyShardFromRows(
      new Map([
        [historyKey([Rank.FIVE]), singlePickRow(botRanks, Rank.FIVE)],
        [
          historyKey([Rank.FIVE, Rank.FIVE, Rank.FIVE]),
          singlePickRow([Rank.ACE, Rank.TWO, Rank.NINE], Rank.ACE),
        ],
        [
          historyKey([Rank.FIVE, Rank.FIVE, Rank.FIVE, Rank.ACE, Rank.KING]),
          singlePickRow([Rank.TWO, Rank.NINE], Rank.TWO),
        ],
      ]),
    );
    await openPoneHand(shard, {
      botKeep: parseHand("5D,AD,2D,9D"),
      playerCards: parseHand("5C,5H,KC,2C,2H,3H"),
    });
    click("Play 5 of clubs");
    await screen.findByText(/^Your play\. Count 10\./u);
    click("Play 5 of hearts");
    await screen.findByText(/^Your play\. Count 16\./u);
    const shown: (string | null)[][] = [];
    const tap = (name: string) => {
      click(name);
      shown.push([name, scoreLineText()]);
    };

    tap("A of diamonds: Count 16");
    tap("5 of diamonds: Bot 10 for 2 (pair)");
    fireEvent.click(screen.getByRole("heading", { name: "Play a hand" }));
    const cleared = scoreLineText();
    tap("5 of clubs: Count 5");
    click("Play K of clubs");
    await screen.findByText(/^Your play\. Count 28\./u);

    expect({
      afterPlay: scoreLineText(),
      cleared,
      drawCount: random.mock.calls.length,
      pressed: screen.queryAllByRole("button", { pressed: true }),
      shown,
    }).toStrictEqual({
      afterPlay: "Count 28",
      cleared: "Count 16",
      drawCount: 1,
      pressed: [],
      shown: [
        ["A of diamonds: Count 16", "Count 16"],
        ["5 of diamonds: Bot 10 for 2 (pair)", "Bot 10 for 2 (pair)"],
        ["5 of clubs: Count 5", "Count 5"],
      ],
    });
  });

  it("assigns bot and player row classes and hides decorative table labels", async () => {
    using random = cutAtQueen();
    await leadKing();
    await finishDealerPegging();

    const history = screen.getByRole("list", { name: "Pegging history" });
    const items = within(history).getAllByRole("listitem");
    const labels = history.previousElementSibling;

    expect({
      botCardRow: items.at(0)?.className.includes(classes.botRow),
      botGoRow: items.at(9)?.className.includes(classes.botRow),
      drawCount: random.mock.calls.length,
      labelText: labels?.textContent,
      labelsHidden: labels?.getAttribute("aria-hidden"),
      resetClass: items.at(4)?.className.includes(classes.resetItem),
      resetText: items.at(4)?.textContent,
      youCardRow: items.at(1)?.className.includes(classes.youRow),
      youGoRow: items.at(8)?.className.includes(classes.youRow),
    }).toStrictEqual({
      botCardRow: true,
      botGoRow: true,
      drawCount: 1,
      labelText: "BotYou",
      labelsHidden: "true",
      resetClass: true,
      resetText: "Reset",
      youCardRow: true,
      youGoRow: true,
    });
  });

  it("shows zero running count and Count 0 when player opens as pone", async () => {
    using random = cutAtQueen();
    await openPoneHand(botShard);

    expect({
      count:
        document.querySelector("progress")?.nextElementSibling?.textContent,
      drawCount: random.mock.calls.length,
      line: scoreLineText(),
    }).toStrictEqual({
      count: "0",
      drawCount: 1,
      line: "Count 0",
    });
  });

  it("shows the starter cut beside a hidden deck, outside pegging history", async () => {
    using random = cutAtQueen();
    await openPoneHand(botShard);

    const history = screen.getByRole("list", { name: "Pegging history" });
    const label = screen.getByText("Starter (cut)");
    const spot = label.parentElement;
    const deckSvg = spot?.querySelector('svg[viewBox="0 0 50 70"]');

    expect({
      deckHidden: deckSvg?.getAttribute("aria-hidden"),
      drawCount: random.mock.calls.length,
      inHistory: history.contains(spot),
      playButtons: within(history).queryAllByRole("button"),
      spotChildren: Array.from((spot as HTMLElement).children).map(
        (child) => child.tagName,
      ),
      starterButtons: within(spot as HTMLElement).queryAllByRole("button"),
      starterText: starterRowText(),
    }).toStrictEqual({
      deckHidden: "true",
      drawCount: 1,
      inHistory: false,
      playButtons: [],
      spotChildren: ["SPAN", "SPAN", "SPAN"],
      starterButtons: [],
      starterText: "Starter (cut)Q♥",
    });
  });

  it("leaves dealer heels beside the starter while Count 0 waits for a play", async () => {
    using random = jest.spyOn(Math, "random").mockReturnValue(8.5 / 40);
    await openPoneHand(botShard);

    expect({
      drawCount: random.mock.calls.length,
      line: scoreLineText(),
      starter: starterRowText(),
    }).toStrictEqual({
      drawCount: 1,
      line: "Count 0",
      starter: "Starter (cut)J♣Bot heels for 2",
    });
  });
});
