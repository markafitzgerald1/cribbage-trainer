import {
  type Card,
  DECK,
  type Rank,
  isSamePhysicalCard,
  serializeCard,
  serializeHand,
} from "../game/Card";
import {
  DEALER,
  type PeggingState,
  countValue,
  legalRanks,
  playRank,
  sayGo,
  startPegging,
} from "../game/pegging";
import { SAID_GO, type TableRun, positionOf } from "./costlyPlayPosition";
import {
  blockedHand,
  leadingHand,
  policyShardAt,
  reviewedHand,
} from "../game/botHand.test.common";
import { describe, expect, it } from "@jest/globals";
import { playerKeep, reviewPegging } from "../game/policyReview";
import type { BotHandResult } from "../game/botHand";

const labels = (
  before: string,
  {
    keep = "AC,8C,9C,JC",
    played,
    seat = "dealer",
  }: {
    keep?: string | undefined;
    played: string;
    seat?: "dealer" | "pone" | undefined;
  },
) => {
  const { count, earlier, held, laid } = positionOf({
    before,
    keep,
    played,
    seat,
  });
  const spell = (runs: readonly TableRun[]) =>
    runs.map((run) => (run === SAID_GO ? run : serializeHand(run))).join(" / ");
  return [count, spell(earlier), serializeHand(held), spell(laid)];
};

const seatName = (seat: number) => (seat === DEALER ? "dealer" : "pone");

const reviewOf = async (hand: BotHandResult) =>
  (await reviewPegging(hand, () => policyShardAt([]))) ?? [];

// The cards on the table are the latest ones that add to the count.
const makingCount = (before: readonly Card[], count: number): Card[] =>
  count === 0
    ? []
    : [
        ...makingCount(
          before.slice(0, -1),
          count - countValue(before.at(-1)!.rank),
        ),
        before.at(-1)!,
      ];

describe("the position a costly play was made in", () => {
  it.each([
    {
      before: "",
      name: "starts from nothing on the first lead",
      played: "JC",

      position: [0, "", "AC,8C,9C,JC", ""],
      seat: "pone" as const,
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
      keep: "7C,8C,9C,JC",
      name: "starts a new count when the play itself would pass 31",
      played: "8C",
      position: [0, "QC,JC,9D / go / go", "7C,8C,9C", ""],
    },
    {
      before: "JD",
      name: "does not take the bot's card for the player's of that rank",
      played: "9C",
      position: [10, "", "AC,8C,9C,JC", "JD"],
    },
  ])("$name", ({ before, keep, played, position, seat }) => {
    expect(labels(before, { keep, played, seat })).toStrictEqual(position);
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
        const [count, , held, laid] = labels(
          serializeHand(hand.plays.slice(0, index).map((play) => play.card)),
          {
            keep: serializeHand(playerKeep(hand)),
            played: serializeCard(card),
            seat: seatName(hand.playerSeat),
          },
        );
        return [
          count,
          held,
          String(laid)
            .replaceAll(/(?: \/ )?go(?: \/ )?/gu, ",")
            .replaceAll(/^,|,$/gu, ""),
        ];
      }),
    ).toStrictEqual(
      review.map(({ before, count, held }) => [
        count,
        serializeHand(held),
        serializeHand(makingCount(before, count)),
      ]),
    );
  });
});

const DEALS = 300;
const EIGHT = 8;
const HAND = 4;

// Distinct cards, as eleven has no factor in common with the deck's size.
const dealtBy = (seed: number) =>
  Array.from(
    { length: EIGHT },
    (_, index) => DECK[(seed * 7 + index * 11) % DECK.length]!,
  );

const flatten = (runs: readonly TableRun[]) =>
  runs.flatMap((run) => (run === SAID_GO ? [SAID_GO] : run.map(serializeCard)));

const heldCard = (keep: readonly Card[], rank: Rank, past: readonly Card[]) =>
  keep.find(
    (held) =>
      held.rank === rank &&
      !past.some((other) => isSamePhysicalCard(other, held)),
  )!;

const readingOf = (
  past: readonly Card[],
  card: Card,
  { keep, seat }: { keep: readonly Card[]; seat: "dealer" | "pone" },
) => {
  const { count, earlier, laid } = positionOf({
    before: serializeHand(past),
    keep: serializeHand(keep),
    played: serializeCard(card),
    seat,
  });
  return [count, flatten(earlier), flatten(laid)];
};

// The same choices on every run, so a failure repeats.
const chosenCard = (
  state: PeggingState,
  keep: readonly Card[],
  { past, seed }: { past: readonly Card[]; seed: number },
) => {
  const legal = legalRanks(state);
  return heldCard(keep, legal[(seed + past.length) % legal.length]!, past);
};

// What the pegging engine recorded, and what was made of the cards alone.
const startDeal = (seed: number) => {
  const cards = dealtBy(seed);
  const keeps = [cards.slice(0, HAND), cards.slice(HAND)];
  return {
    derived: [] as unknown[],
    engine: [] as unknown[],
    keeps,
    past: [] as Card[],
    seed,
    state: startPegging(
      keeps[0]!.map(({ rank }) => rank),
      keeps[1]!.map(({ rank }) => rank),
    ),
    table: [] as string[],
  };
};

// Records both readings of the position, then lays the card.
const layCard = (deal: ReturnType<typeof startDeal>, reset: number) => {
  const { derived, engine, keeps, past, seed, state, table } = deal;
  const keep = keeps[state.next]!;
  const card = chosenCard(state, keep, { past, seed });
  engine.push([state.count, table.slice(0, reset), table.slice(reset)]);
  derived.push(readingOf(past, card, { keep, seat: seatName(state.next) }));
  past.push(card);
  table.push(serializeCard(card));
  return playRank(state, card.rank);
};

const playOut = (seed: number) => {
  const deal = startDeal(seed);
  let reset = 0;
  while (!deal.state.finished) {
    if (legalRanks(deal.state).length === 0) {
      deal.state = sayGo(deal.state);
      deal.table.push(SAID_GO);
    } else {
      deal.state = layCard(deal, reset);
    }
    if (deal.state.steps.at(-1)!.kind === "reset") {
      reset = deal.table.length;
    }
  }
  return { derived: deal.derived, engine: deal.engine };
};

describe("the goes shown for a costly play", () => {
  it("are the ones the pegging engine records, deal after deal", () => {
    const hands = Array.from({ length: DEALS }, (_, seed) => playOut(seed));

    expect(hands.flatMap(({ derived }) => derived)).toStrictEqual(
      hands.flatMap(({ engine }) => engine),
    );
    expect(JSON.stringify(hands)).toContain('"go","go"');
  });
});
