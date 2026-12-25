import {
  blockedHand,
  leadingHand,
  policyShardAt,
  reviewedHand,
} from "../game/botHand.test.common";
import { describe, expect, it } from "@jest/globals";
import { isSamePhysicalCard, serializeCard, serializeHand } from "../game/Card";
import { playerKeep, reviewPegging } from "../game/policyReview";
import type { BotHandResult } from "../game/botHand";
import { positionOf } from "./costlyPlayPosition";

const labels = (
  before: string,
  { keep = "AC,8C,9C,JC", played }: { keep?: string; played: string },
) => {
  const { count, earlier, held, laid } = positionOf({ before, keep, played });
  return [count, ...[earlier, held, laid].map(serializeHand)];
};

const reviewOf = async (hand: BotHandResult) =>
  (await reviewPegging(hand, () => policyShardAt([]))) ?? [];

describe("the position a costly play was made in", () => {
  it.each([
    {
      before: "",
      name: "starts from nothing on the first lead",
      played: "JC",
      position: [0, "", "AC,8C,9C,JC", ""],
    },
    {
      before: "QC,JC,QH",
      name: "keeps the count going to exactly 31",
      played: "AC",
      position: [30, "", "AC,8C,9C", "QC,JC,QH"],
    },
    {
      before: "QC,JC,QH,AC,5C",
      name: "starts a new count after 31",
      played: "8C",
      position: [5, "QC,JC,QH,AC", "8C,9C", "5C"],
    },
    {
      before: "QC,JC,9D",
      name: "starts a new count when the play itself would pass 31",
      played: "8C",
      position: [0, "QC,JC,9D", "AC,8C,9C", ""],
    },
    {
      before: "JD",
      name: "does not take the bot's card for the player's of that rank",
      played: "9C",
      position: [10, "", "AC,8C,9C,JC", "JD"],
    },
  ])("$name", ({ before, played, position }) => {
    expect(labels(before, { played })).toStrictEqual(position);
  });

  it.each([
    { hand: reviewedHand, name: "a hand that reaches 31" },
    { hand: blockedHand, name: "a hand with a card over 31" },
    { hand: leadingHand, name: "a hand led from pone" },
  ])("matches what the review replays for $name", async ({ hand }) => {
    const review = await reviewOf(hand);

    expect(review).not.toHaveLength(0);
    expect(
      review.map(({ card }) => {
        const index = hand.plays.findIndex((play) =>
          isSamePhysicalCard(play.card, card),
        );
        return labels(
          serializeHand(hand.plays.slice(0, index).map((play) => play.card)),
          {
            keep: serializeHand(playerKeep(hand)),
            played: serializeCard(card),
          },
        ).filter((_, field) => field !== 1);
      }),
    ).toStrictEqual(
      review.map(({ count, held, laid }) => [
        count,
        serializeHand(held),
        serializeHand(laid),
      ]),
    );
  });
});
