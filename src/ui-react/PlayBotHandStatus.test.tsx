import { act, render, screen } from "@testing-library/react";
import { botHandDeal, botShard } from "../game/botHand.test.common";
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
import { DEALER } from "../game/pegging";
import { PlayBotHand } from "./PlayBotHand";
import { STATUS_DELAY_MS } from "./useSettledStatus";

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
      await clock.elapse(STATUS_DELAY_MS - 1);
      const atReply = statusText();
      await clock.elapse(1);
      return atReply;
    };
    cut();
    await deliver();
    const opening = statusText();
    click("Play K of hearts");
    await clock.elapse(STATUS_DELAY_MS * 4);
    const whileBotMoves = statusText();
    const atReply = await deliver();

    expect({
      atReply,
      replied: statusText(),
      whileBotMoves,
    }).toStrictEqual({
      atReply: opening,
      replied:
        "You played K of hearts. Bot played 5 of clubs. Your play. Count 25. Pegging: you 0, bot 0.",
      whileBotMoves: opening,
    });
    expect(random).toHaveBeenCalledWith();
  });

  // A region hidden behind the trainer is not read, so the news waits for it.
  it("holds news while the player is on the trainer, and writes it on return", async () => {
    using random = cutAtQueen();
    const play = (isHidden: boolean) => (
      <PlayBotHand
        deal={() => Promise.resolve(botHandDeal)}
        isHidden={isHidden}
        lookupShard={() => botShard}
        playerSeat={DEALER}
      />
    );
    const { rerender } = render(play(false));
    await openDeal();
    using clock = fakeClock();
    cut();
    await clock.elapse(0);
    rerender(play(true));
    await clock.elapse(STATUS_DELAY_MS);
    const whileAway = screen.getByRole("status", { hidden: true }).textContent;
    rerender(play(false));
    const onReturn = statusText();
    await clock.elapse(STATUS_DELAY_MS);

    expect([whileAway, onReturn, statusText()]).toStrictEqual([
      "",
      "",
      "Bot played Q of clubs. Your play. Count 10. Pegging: you 0, bot 0.",
    ]);
    expect(random).toHaveBeenCalledWith();
  });
});
