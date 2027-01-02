import {
  DEALER,
  PONE,
  type PeggingEvent,
  RESET,
  type Seat,
  historyKey,
} from "./pegging";
import {
  type PolicyRow,
  type PolicyShard,
  parsePolicyShard,
} from "./pegPolicyShard";
import { Rank, isSamePhysicalCard, parseCard, parseHand } from "./Card";
import type { BotHandResult } from "./botHand";

export const botHandDeal = {
  botDiscard: parseHand("4H,8H"),
  botKeep: parseHand("5C,5D,9C,QC"),
  playerCards: parseHand("KC,KH,6H,JH,2H,3H"),
  playerSeat: DEALER,
} as const;

const header = [67, 80, 83, 49];
export const emptyBotShard = parsePolicyShard(
  Uint8Array.of(...header, 0, 0, 0, 0),
);

// Opening, Q-K, and Q-K-5-6-reset, with all mass on Q, 5, and 9.
const historyDeltas = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0xdc, 0, 0, 0, 0, 0, 0, 0],
  [0, 0x65, 0x0f, 0, 0, 0, 0, 0],
];
const menus = [
  [4, 8, 11, 0],
  [4, 8, 0, 0],
  [4, 8, 0, 0],
];
const counts = [
  [0, 0, 0, 0, 0xe8, 3],
  [0xe8, 3, 0, 0],
  [0, 0, 0xe8, 3],
];
export const botShardBytes = Uint8Array.of(
  ...header,
  ...[3, 0, 0, 0],
  ...historyDeltas.flat(),
  ...menus.flat(),
  ...[3, 2, 2],
  ...[1, 1, 1],
  ...counts.flat(),
);

export const botShard = parsePolicyShard(botShardBytes);

export const policyShardFromRows = (
  rows: ReadonlyMap<number, PolicyRow>,
): PolicyShard => ({
  lookup: (key) => rows.get(key) ?? null,
  rowCount: rows.size,
});

export const policyRow = (
  ranks: readonly Rank[],
  frequencies: readonly number[],
  supported = true,
): PolicyRow => ({ costs: null, counts: frequencies, ranks, supported });

export const costedRow = (
  ranks: readonly Rank[],
  frequencies: readonly number[],
  costs: readonly number[],
): PolicyRow => ({ ...policyRow(ranks, frequencies), costs });

export const policyShardAt = (
  entries: readonly (readonly [
    history: readonly PeggingEvent[],
    row: PolicyRow,
  ])[],
) =>
  policyShardFromRows(
    new Map(entries.map(([history, row]) => [historyKey(history), row])),
  );

// Only what a review reads: the cards, the seats and the order of play.
export const playedHand = ({
  deal = null,
  discard,
  keeps: [pone, dealer],
  playerSeat,
  plays,
}: {
  readonly deal?: string | null;
  readonly discard: string;
  readonly keeps: readonly [string, string];
  readonly playerSeat: Seat;
  readonly plays: string;
}) => {
  const keeps = [parseHand(pone), parseHand(dealer)] as const;
  const crib = parseHand(discard);
  const dealt = [...(playerSeat === PONE ? keeps[0] : keeps[1]), ...crib];
  return {
    crib,
    keeps,
    playerDeal:
      deal === null
        ? dealt
        : parseHand(deal).map((card) =>
            dealt.find((other) => isSamePhysicalCard(card, other)),
          ),
    playerSeat,
    plays: plays.split(",").map((specifier) => {
      const card = parseCard(specifier);
      const isPone = keeps[0].some(
        ({ rank, suit }) => rank === card.rank && suit === card.suit,
      );
      return { card, seat: isPone ? 0 : 1 };
    }),
  } as unknown as BotHandResult;
};

// At 25 the player still holds a 9, which would pass 31.
export const blockedHand = playedHand({
  discard: "3D,4D",
  keeps: ["10D,5D,QD,JD", "AC,2C,9C,KC"],
  playerSeat: DEALER,
  plays: "10D,KC,5D,2C,AC,QD,9C,JD",
});

// A dealer throwing 9S AD from these six trails the best discard by 0.0001.
export const reviewedHand = playedHand({
  discard: "9S,AD",
  keeps: ["5C,5D,QC,QH", "AC,8C,9C,JC"],
  playerSeat: DEALER,
  plays: "QC,JC,QH,AC,5C,8C,5D,9C",
});
export const FIRST_CHOICE: readonly PeggingEvent[] = [Rank.QUEEN];
export const SECOND_CHOICE: readonly PeggingEvent[] = [
  Rank.QUEEN,
  Rank.JACK,
  Rank.QUEEN,
  Rank.ACE,
  RESET,
  Rank.FIVE,
];
export const firstMenu = [Rank.ACE, Rank.EIGHT, Rank.NINE, Rank.JACK];
export const secondMenu = [Rank.EIGHT, Rank.NINE];

// The hand's first play is the last rank of the first menu; its second costs 0.18.
export const costedShard = (
  firstFrequencies: readonly number[],
  firstCosts: readonly number[],
) =>
  policyShardAt([
    [FIRST_CHOICE, costedRow(firstMenu, firstFrequencies, firstCosts)],
    [SECOND_CHOICE, costedRow(secondMenu, [250, 750], [18, 0])],
  ]);

// The policy always leads the ace here, so the jack played is one it never makes.
export const costedNeverShard = costedShard([1000, 0, 0, 0], [0, 40, 50, 62]);

// Leads from pone, and still has a choice after the bot's first go.
export const leadingHand = playedHand({
  discard: "AD,2D",
  keeps: ["2C,3C,4C,10C", "8C,9C,QC,KC"],
  playerSeat: PONE,
  plays: "10C,KC,4C,3C,2C,QC,9C,8C",
});

// Without costs, as version 1 policy files have none.
export const frequencyShard = policyShardAt([
  [FIRST_CHOICE, policyRow(firstMenu, [0, 3, 200, 797])],
  [SECOND_CHOICE, policyRow(secondMenu, [250, 750])],
]);
export const neverShard = policyShardAt([
  [FIRST_CHOICE, policyRow(firstMenu, [1000, 0, 0, 0])],
  [SECOND_CHOICE, policyRow(secondMenu, [500, 500])],
]);

export const smallCostsShard = costedShard([0, 3, 200, 797], [2060, 31, 0, 4]);
// The jack played costs nothing, and neither does the nine.
export const sharedBestShard = costedShard([0, 300, 200, 500], [9, 9, 0, 0]);
// The bot always plays the nine, though the jack played is the cheapest.
export const cheapestNeverShard = costedShard([0, 0, 1000, 0], [31, 9, 4, 0]);

const toThirtyOne = [Rank.QUEEN, Rank.KING, Rank.FIVE, Rank.SIX];

// The two choices a dealer has when botHandDeal is played out, king of hearts first.
export const lossShard = (
  firstCosts: readonly number[],
  secondCosts: readonly number[],
) =>
  policyShardAt([
    [
      [Rank.QUEEN],
      costedRow([Rank.SIX, Rank.JACK, Rank.KING], [400, 300, 300], firstCosts),
    ],
    [
      [...toThirtyOne, RESET, Rank.NINE],
      costedRow([Rank.JACK, Rank.KING], [500, 500], secondCosts),
    ],
  ]);
