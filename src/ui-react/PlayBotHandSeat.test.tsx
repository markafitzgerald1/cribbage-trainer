/* jscpd:ignore-start */
import { click, openDeal } from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { BotHandDeal } from "../game/botHandDeal";
import { PlayBotHand } from "./PlayBotHand";
import type { PlayEvent } from "../ui/trackEvent";
import { emptyBotShard } from "../game/botHand.test.common";
import { parseHand } from "../game/Card";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

// Four of a rank leave the bot no choice, so it needs no policy.
const mountForcedBot = (events: PlayEvent[]) =>
  render(
    <PlayBotHand
      deal={(playerSeat: BotHandDeal["playerSeat"]) =>
        Promise.resolve({
          botDiscard: parseHand("QS,KS"),
          botKeep: parseHand("9C,9D,9H,9S"),
          playerCards: parseHand("AC,2D,3H,4S,JD,KD"),
          playerSeat,
        })
      }
      lookupShard={() => emptyBotShard}
      reportEvent={(...event) => {
        events.push(event);
      }}
    />,
  );

// The cards, not the status, say whose turn it is: the status is written later.
const playableCard = () =>
  screen
    .queryAllByRole<HTMLButtonElement>("button", { name: /^Play /u })
    .find((card) => !card.disabled);

const playToEnd = async (): Promise<void> => {
  const playable = await waitFor(() => {
    const card = playableCard();

    expect(
      card ?? screen.queryByRole("region", { name: "Hand complete" }),
    ).not.toBeNull();

    return card;
  });
  if (playable) {
    fireEvent.click(playable);
    await playToEnd();
  }
};

const seatOfNextHand = async () => {
  await openDeal();
  const seat = screen.getByText(/^You are the /u).textContent;
  click("Discard J of diamonds");
  click("Discard K of diamonds");
  click("Discard and cut");
  await playToEnd();
  return seat;
};

// A hand is reported three times: started, discarded and completed.
const reportedSeats = (events: readonly PlayEvent[]) =>
  events.flatMap(([, parameters]) =>
    "seat" in parameters ? [`You are the ${parameters.seat}.`] : [],
  );

const DEALER_TEXT = "You are the dealer.";
const PONE_TEXT = "You are the pone.";

describe("the seat in each hand against the bot", () => {
  it.each([
    { draw: 0, first: DEALER_TEXT, second: PONE_TEXT },
    { draw: 0.5, first: PONE_TEXT, second: DEALER_TEXT },
  ])(
    "draws $first first, swaps every hand, then draws again on a new visit",
    async ({ draw, first, second }) => {
      using random = jest.spyOn(Math, "random").mockReturnValue(draw);
      const events: PlayEvent[] = [];
      const visit = mountForcedBot(events);

      const seats = [
        await seatOfNextHand(),
        await seatOfNextHand(),
        await seatOfNextHand(),
      ];
      visit.unmount();
      mountForcedBot(events);
      seats.push(await seatOfNextHand());

      expect(seats).toStrictEqual([first, second, first, first]);
      expect(reportedSeats(events)).toStrictEqual(
        seats.flatMap((seat) => [seat, seat, seat]),
      );
      // Each hand cuts once, and only a visit's first hand draws a seat.
      expect(random).toHaveBeenCalledTimes(6);
    },
  );
});
