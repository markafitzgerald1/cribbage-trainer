/* jscpd:ignore-start */
import {
  type BotShardLookup,
  type PlayingBotHand,
  advanceBotHand,
  startBotHand,
} from "../game/botHand";
import {
  botHandDeal,
  botShard,
  emptyBotShard,
} from "../game/botHand.test.common";
import {
  button,
  click,
  cut,
  cutAtQueen,
  mountCustomBotHandDeal,
  mountPlayBotHand,
  openDeal,
  openDealerPegging,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { PONE } from "../game/pegging";
import type { PolicyShard } from "../game/pegPolicyShard";
import { announceHand } from "./playBotHandHistory";
import { parseHand } from "../game/Card";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

// A click from the keyboard: the button holds focus when it is activated.
const activate = (name: string) => {
  button(name).focus();
  click(name);
};

const focused = () => document.activeElement?.getAttribute("aria-label");

const cutFromKeyboard = async (lookup: BotShardLookup) => {
  mountPlayBotHand(lookup);
  await openDeal();
  activate("Discard 2 of hearts");
  activate("Discard 3 of hearts");
  activate("Discard and cut");
};

// A bot whose policy arrives only when the test sends it.
const slowBot = () => {
  let send: (shard: PolicyShard | null) => void = () => null;
  return {
    answer: (shard: PolicyShard | null) => send(shard),
    lookup: () =>
      new Promise<PolicyShard | null>((resolve) => {
        send = resolve;
      }),
  };
};

const cutWithSlowBot = async () => {
  const bot = slowBot();
  await cutFromKeyboard(bot.lookup);
  return bot;
};

describe("play a hand by keyboard and screen reader", () => {
  it("moves focus to the first playable card after the cut and each play", async () => {
    using random = cutAtQueen();
    await cutFromKeyboard(() => botShard);
    await screen.findByText(/^Your play\. Count 10\./u);
    const afterCut = focused();

    activate("Play K of hearts");
    await screen.findByText(/^Your play\. Count 25\./u);

    expect({
      afterCut,
      afterPlay: focused(),
      draws: random.mock.calls.length,
    }).toStrictEqual({
      afterCut: "Play K of hearts",
      afterPlay: "Play 6 of hearts",
      draws: 1,
    });
  });

  it("leaves focus where the player put it while the bot moves", async () => {
    using random = cutAtQueen();
    const bot = await cutWithSlowBot();
    const elsewhere = screen.getByRole("radio", { name: "Ascending" });
    elsewhere.focus();
    bot.answer(botShard);
    await screen.findByText(/^Your play\. Count 10\./u);
    const kept = document.activeElement === elsewhere;
    fireEvent.click(elsewhere);

    expect({
      draws: random.mock.calls.length,
      kept,
      keptThroughSort: document.activeElement === elsewhere,
    }).toStrictEqual({ draws: 1, kept: true, keptThroughSort: true });
  });

  it("moves focus to the retry button when the bot cannot answer", async () => {
    using random = cutAtQueen();
    await cutFromKeyboard(() => emptyBotShard);
    await screen.findByRole("alert");

    expect({
      draws: random.mock.calls.length,
      focus: document.activeElement?.textContent,
    }).toStrictEqual({ draws: 1, focus: "Try again" });
  });

  it("still says the bot's card when its next turn fails", async () => {
    using random = cutAtQueen();
    const dealt = startBotHand(botHandDeal, parseHand("2H,3H"));
    const afterLead = (await advanceBotHand(
      dealt,
      () => botShard,
    )) as PlayingBotHand;

    expect({
      draws: random.mock.calls.length,
      said: announceHand({ kind: "retry-policy" }, afterLead),
    }).toStrictEqual({ draws: 1, said: "Bot played Q of clubs." });
  });

  it("leaves focus on a played card when the bot cannot answer", async () => {
    using random = cutAtQueen();
    const bot = await cutWithSlowBot();
    bot.answer(botShard);
    await screen.findByText(/^Your play\. Count 10\./u);
    click("Play K of hearts");
    const elsewhere = button("Q of clubs: Count 10");
    elsewhere.focus();
    bot.answer(null);
    // Waiting for the alert lets the failed turn finish rendering.
    const alert = await screen.findByRole("alert");

    expect({
      draws: random.mock.calls.length,
      kept: document.activeElement === elsewhere,
      shown: alert.textContent,
    }).toStrictEqual({
      draws: 1,
      kept: true,
      shown: "Bot pegging policy is unavailable.",
    });
  });

  it("says the bot's card and each go since the player's last card", async () => {
    using random = cutAtQueen();
    mountPlayBotHand(() => botShard);
    await openDealerPegging();
    const announcer = screen.getByRole("status");
    const opening = announcer.textContent;
    click("Play K of hearts");
    await screen.findByText(/^Your play\. Count 25\./u);
    const reply = announcer.textContent;
    click("Play 6 of hearts");
    await screen.findByText(/^Your play\. Count 9\./u);
    const afterReset = announcer.textContent;
    click("Play K of clubs");
    await screen.findByText(/^Your play\. Count 0\./u);

    expect({
      afterGo: announcer.textContent,
      afterReset,
      draws: random.mock.calls.length,
      opening,
      reply,
    }).toStrictEqual({
      afterGo:
        "Your play. Count 0. Pegging: you 2, bot 1. Bot played 5 of diamonds. You said go. Bot said go.",
      afterReset:
        "Your play. Count 9. Pegging: you 2, bot 0. Bot played 9 of clubs.",
      draws: 1,
      opening:
        "Your play. Count 10. Pegging: you 0, bot 0. Bot played Q of clubs.",
      reply:
        "Your play. Count 25. Pegging: you 0, bot 0. Bot played 5 of clubs.",
    });
  });

  it("says the bot's last card when the bot ends the hand", async () => {
    using random = cutAtQueen();
    mountCustomBotHandDeal(() => botShard, {
      ...botHandDeal,
      // A bot holding one rank never consults its policy.
      botKeep: parseHand("KC,KD,KH,KS"),
      playerCards: parseHand("AH,AS,AD,AC,2H,3H"),
      playerSeat: PONE,
    });
    await openDeal();
    cut();
    // Wait right after each click, so the bot's turns land inside the wait.
    const ready = (suit: string) =>
      waitFor(() => expect(button(`Play A of ${suit}`).disabled).toBe(false));
    click("Play A of hearts");
    await ready("spades");
    click("Play A of spades");
    await ready("diamonds");
    click("Play A of diamonds");
    await ready("clubs");
    click("Play A of clubs");
    await screen.findByRole("region", { name: "Hand complete" });

    expect({
      draws: random.mock.calls.length,
      said: screen.getByRole("status").textContent,
    }).toStrictEqual({
      draws: 1,
      said: "Hand complete. Bot said go. You said go. Bot played K of hearts. You said go. Bot played K of spades. Bot 20 for 3 (pair, last card). Totals: you 15, bot 27.",
    });
  });
});
