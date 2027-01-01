import { act, screen } from "@testing-library/react";
import {
  click,
  cut,
  cutAtQueen,
  fakeClock,
  mountPlayBotHand,
  openDeal,
  slowBot,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import type { BotShardLookup } from "../game/botHand";
import { STATUS_DELAY_MS } from "./useSettledStatus";
import { botShard } from "../game/botHand.test.common";

jest.mock("../game/botHandDeal");

// The deal opens in real time, and the test then moves the clock by hand.
const openOnFakeClock = async (lookup: BotShardLookup) => {
  mountPlayBotHand(lookup);
  await openDeal();
  return fakeClock();
};

const statusText = () => screen.getByRole("status").textContent;

const focused = () => document.activeElement?.getAttribute("aria-label");

describe("play a hand status timing", () => {
  // VoiceOver drops a polite update made in the same task as a focus move.
  it("writes the news only after focus has moved to a card", async () => {
    using random = cutAtQueen();
    using clock = await openOnFakeClock(() => botShard);
    cut();
    await clock.elapse(0);
    const atFocus = [focused(), statusText()];
    await clock.elapse(STATUS_DELAY_MS - 1);
    const justBefore = statusText();
    await clock.elapse(1);

    expect({
      atFocus,
      justBefore,
      written: statusText(),
    }).toStrictEqual({
      atFocus: ["Play K of hearts", ""],
      justBefore: "",
      written:
        "Bot played Q of clubs. Your play. Count 10. Pegging: you 0, bot 0.",
    });
    // Fake timers draw too, so the cut's own draw cannot be counted here.
    expect(random).toHaveBeenCalledWith();
  });

  // A first line replaced by a second before it is spoken is lost.
  it("writes both cards at once when the bot answers slowly", async () => {
    using random = cutAtQueen();
    const bot = slowBot();
    using clock = await openOnFakeClock(bot.lookup);
    const deliver = async () => {
      act(() => {
        bot.answer(botShard);
      });
      // The timer starts once the reply has rendered, which ends the first wait.
      await clock.elapse(0);
      await clock.elapse(STATUS_DELAY_MS);
    };
    cut();
    await deliver();
    const opening = statusText();
    click("Play K of hearts");
    await clock.elapse(STATUS_DELAY_MS * 4);
    const whileBotMoves = statusText();
    await deliver();

    expect({
      replied: statusText(),
      whileBotMoves,
    }).toStrictEqual({
      replied:
        "You played K of hearts. Bot played 5 of clubs. Your play. Count 25. Pegging: you 0, bot 0.",
      whileBotMoves: opening,
    });
    expect(random).toHaveBeenCalledWith();
  });
});
