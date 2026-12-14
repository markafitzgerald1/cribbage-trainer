/* jscpd:ignore-start */
import * as classes from "./PlayBotHand.module.css";
import { DEALER, PONE, historyKey } from "../game/pegging";
import { Rank, parseHand } from "../game/Card";
import { botHandDeal, botShard } from "../game/botHand.test.common";
import {
  button,
  click,
  cut,
  cutAtQueen,
  finishDealerPegging,
  mountCustomBotHandDeal,
  mountPlayBotHand,
  openDeal,
  openDealerPegging,
  policyShardFromRows,
  scoreLineText,
  scoredCards,
  singlePickRow,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { screen, within } from "@testing-library/react";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

const leadKing = async () => {
  mountPlayBotHand(() => botShard);
  await openDealerPegging();
  click("Play K of hearts");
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

  it("shows a tapped card's score until it is tapped again or a new score lands", async () => {
    using random = cutAtQueen();
    await leadKing();
    await screen.findByText(/^Your play\. Count 25\./u);

    click("Play 6 of hearts");
    await screen.findByText(/^Your play\. Count 9\./u);
    const latest = scoreLineText();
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
      drawCount: random.mock.calls.length,
      latest,
      newScore: scoreLineText(),
      tapped,
      untapped,
    }).toStrictEqual({
      afterGo: "Bot go for 1",
      drawCount: 1,
      latest: "You 31 for 2",
      newScore: "You last card for 1",
      tapped: ["You 31 for 2", "true"],
      untapped: ["Bot go for 1", "false"],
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

  it("shows zero running count when player opens as pone", async () => {
    using random = cutAtQueen();
    mountCustomBotHandDeal(() => botShard, {
      ...botHandDeal,
      playerSeat: PONE,
    });

    await openDeal();
    cut();
    await screen.findByText(/^Your play\. Count 0\./u);

    expect({
      count:
        document.querySelector("progress")?.nextElementSibling?.textContent,
      drawCount: random.mock.calls.length,
    }).toStrictEqual({
      count: "0",
      drawCount: 1,
    });
  });
});
