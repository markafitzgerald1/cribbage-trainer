/* jscpd:ignore-start */
import { DEALER, PONE, type Seat } from "../game/pegging";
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
  hasButtonFocus,
  mountCustomBotHandDeal,
  mountPlayBotHand,
  openDeal,
  openDealerPegging,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { BotShardLookup } from "../game/botHand";
import type { PolicyShard } from "../game/pegPolicyShard";
import { clearStoredSortOrder } from "../ui/sortOrderPreference";
import { parseHand } from "../game/Card";
import userEvent from "@testing-library/user-event";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

// A click from the keyboard: the button holds focus when it is activated.
const activate = (name: string) => {
  button(name).focus();
  click(name);
};

const focused = () => document.activeElement?.getAttribute("aria-label");

const selectDiscards = async (lookup: BotShardLookup) => {
  clearStoredSortOrder();
  mountPlayBotHand(lookup);
  await openDeal();
  activate("Discard 2 of hearts");
  activate("Discard 3 of hearts");
  button("Discard and cut").focus();
};

const cutFromKeyboard = async (lookup: BotShardLookup) => {
  await selectDiscards(lookup);
  click("Discard and cut");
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

const playToTheLastAce = async () => {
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
};

describe("play a hand by keyboard and screen reader", () => {
  it("focuses the first playable card but waits for a fresh Enter press", async () => {
    using random = cutAtQueen();
    const user = userEvent.setup();
    await selectDiscards(() => botShard);
    await user.keyboard("{Enter>3/}");

    expect(focused()).toBe("Play K of hearts");

    await screen.findByText(/Your play\. Count 10\./u);

    await user.keyboard("{Enter}");
    await screen.findByText(/Your play\. Count 25\./u);

    expect({
      afterPlay: focused(),
      draws: random.mock.calls.length,
    }).toStrictEqual({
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
    await screen.findByText(/Your play\. Count 10\./u);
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
      focus: hasButtonFocus("Try again", "Bot pegging policy is unavailable."),
    }).toStrictEqual({ draws: 1, focus: true });
  });

  it("leaves focus on a played card when the bot cannot answer", async () => {
    using random = cutAtQueen();
    const bot = await cutWithSlowBot();
    bot.answer(botShard);
    await screen.findByText(/Your play\. Count 10\./u);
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

  // A screen reader can miss the first text of a live region added with it.
  it.each<{ readonly seat: Seat; readonly who: string }>([
    { seat: DEALER, who: "dealer" },
    { seat: PONE, who: "pone" },
  ])(
    "puts the opening news in a status that was already empty, as $who",
    async ({ seat }) => {
      using random = cutAtQueen();
      mountPlayBotHand(() => botShard, seat);
      await openDeal();
      const announcer = screen.getByRole("status");
      const beforeCut = announcer.textContent;
      cut();
      await screen.findByText(/Your play\. Count/u);
      click("Play K of hearts");
      const afterFirstPlay = await screen.findByText(
        /^You played K of hearts\./u,
      );

      expect({
        beforeCut,
        draws: random.mock.calls.length,
        same: afterFirstPlay === announcer,
      }).toStrictEqual({ beforeCut: "", draws: 1, same: true });
    },
  );

  it("says pegging is resolving while the bot leads", async () => {
    using random = cutAtQueen();
    await cutWithSlowBot();

    expect(screen.getByRole("status").textContent).toBe(
      "Resolving pegging. Count 0. Pegging: you 0, bot 0.",
    );
    expect(random).toHaveBeenCalledTimes(1);
  });

  it("says the player's card, then the bot's card and each go after it", async () => {
    using random = cutAtQueen();
    mountPlayBotHand(() => botShard);
    await openDealerPegging();
    const announcer = screen.getByRole("status");
    const opening = announcer.textContent;
    click("Play K of hearts");
    await screen.findByText(/Your play\. Count 25\./u);
    const reply = announcer.textContent;
    click("Play 6 of hearts");
    await screen.findByText(/Your play\. Count 9\./u);
    const afterReset = announcer.textContent;
    click("Play K of clubs");
    await screen.findByText(/Your play\. Count 0\./u);

    expect({
      afterGo: announcer.textContent,
      afterReset,
      draws: random.mock.calls.length,
      opening,
      reply,
    }).toStrictEqual({
      afterGo:
        "You played K of clubs. Bot played 5 of diamonds. You said go. Bot said go. Your play. Count 0. Pegging: you 2, bot 1.",
      afterReset:
        "You played 6 of hearts. Bot played 9 of clubs. Your play. Count 9. Pegging: you 2, bot 0.",
      draws: 1,
      opening:
        "Bot played Q of clubs. Your play. Count 10. Pegging: you 0, bot 0.",
      reply:
        "You played K of hearts. Bot played 5 of clubs. Your play. Count 25. Pegging: you 0, bot 0.",
    });
  });

  it("says the player's card, then the bot's last card, when the bot ends the hand", async () => {
    using random = cutAtQueen();
    await playToTheLastAce();
    click("Play A of clubs");
    await screen.findByRole("region", { name: "Hand complete" });

    expect({
      draws: random.mock.calls.length,
      said: screen.getByRole("status").textContent,
    }).toStrictEqual({
      draws: 1,
      said: "You played A of clubs. Bot said go. You said go. Bot played K of hearts. You said go. Bot played K of spades. Bot 20 for 3 (pair, last card). Hand complete. Totals: you 15, bot 27.",
    });
  });

  const focusKeptThrough = async (
    start: string,
    arrives: string,
    finish: () => void = () => null,
  ) => {
    const elsewhere = document.body.appendChild(
      document.createElement("button"),
    );
    try {
      click(start);
      elsewhere.focus();
      finish();
      await screen.findByRole("button", { name: arrives });
      return document.activeElement === elsewhere;
    } finally {
      elsewhere.remove();
    }
  };

  it("leaves focus where the player put it while the cards are dealt", async () => {
    let deal: () => void = () => null;
    mountPlayBotHand(
      () => botShard,
      PONE,
      () =>
        new Promise((resolve) => {
          deal = () => resolve({ ...botHandDeal, playerSeat: PONE });
        }),
    );

    await expect(
      focusKeptThrough("Deal", "Discard 2 of hearts", () => deal()),
    ).resolves.toBe(true);
  });

  it("leaves focus where the player put it when the bot ends the hand", async () => {
    using random = cutAtQueen();
    await playToTheLastAce();
    const kept = await focusKeptThrough("Play A of clubs", "Deal");

    expect({
      draws: random.mock.calls.length,
      kept,
    }).toStrictEqual({ draws: 1, kept: true });
  });
});
