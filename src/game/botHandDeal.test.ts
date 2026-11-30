import * as cards from "./Card";
import { DEALER, PONE } from "./pegging";
import { describe, expect, it, jest } from "@jest/globals";
import { dealBotHand } from "./botHandDeal";

const playerCards = "AC,2C,3C,4D,5C,6C";
const botCards = "3H,AS,QH,10D,3D,QD";

describe("dealBotHand", () => {
  it.each([
    {
      botHand: "AD,10C,5D,9H,KC,AS",
      expectedDiscard: "KC,10C",
      playerHand: playerCards,
      playerSeat: PONE,
    },
    {
      botHand: "4C,5D,7D,3H,2S,9D",
      expectedDiscard: "9D,7D",
      playerHand: playerCards,
      playerSeat: DEALER,
    },
    // These two player hands leave the bot with the same six cards.
    {
      botHand: botCards,
      expectedDiscard: "QH,QD",
      playerHand: "10C,7S,7H,KH,7D,5C",
      playerSeat: PONE,
    },
    {
      botHand: botCards,
      expectedDiscard: "QH,QD",
      playerHand: "KC,AC,AD,2S,10H,AH",
      playerSeat: PONE,
    },
  ] as const)(
    "discards $expectedDiscard with $playerHand hidden",
    async (testCase) => {
      const { botHand, expectedDiscard, playerHand, playerSeat } = testCase;
      using random = jest.spyOn(Math, "random");
      using storage = jest.spyOn(Storage.prototype, "setItem");
      const deck = [...cards.DECK];
      for (const card of cards.parseHand(`${playerHand},${botHand}`)) {
        const position = deck.findIndex((candidate) =>
          cards.isSamePhysicalCard(candidate, card),
        );
        random.mockReturnValueOnce((position + 0.5) / deck.length);
        deck.splice(position, 1);
      }

      const deal = await dealBotHand(playerSeat);

      expect([
        deal.playerSeat,
        cards.serializeHand(deal.playerCards),
      ]).toStrictEqual([playerSeat, playerHand]);
      expect(cards.serializeHand(deal.botDiscard)).toBe(expectedDiscard);
      expect(
        cards
          .serializeHand([...deal.botKeep, ...deal.botDiscard])
          .split(",")
          .sort(),
      ).toStrictEqual(botHand.split(",").sort());
      expect(random).toHaveBeenCalledTimes(12);
      expect(storage).not.toHaveBeenCalled();
    },
  );
});
