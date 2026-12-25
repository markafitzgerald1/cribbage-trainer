import type {
  BotHandResult,
  BotShardLookup,
  PlayingBotHand,
} from "../game/botHand";
import { CribRole, randomCribRole } from "../game/expectedCribPoints";
import { DEALER, PONE, type Seat, otherSeat } from "../game/pegging";
import type { BotHandDeal } from "../game/botHandDeal";

type AttemptScreen =
  | { readonly kind: "dealing"; readonly playerSeat: Seat }
  | { readonly kind: "deal-error" }
  | { readonly kind: "discard"; readonly deal: BotHandDeal }
  | {
      readonly kind: "pegging";
      readonly hand: PlayingBotHand;
      readonly busy: boolean;
      readonly lookup: BotShardLookup;
    }
  | {
      readonly kind: "complete";
      readonly hand: BotHandResult;
      readonly lookup: BotShardLookup;
    }
  | {
      readonly kind: "retry-policy";
      readonly hand: PlayingBotHand;
      readonly lookup: BotShardLookup;
    };

export type Screen =
  { readonly kind: "ready" } | (AttemptScreen & { readonly tryId: string });

export function screenSeat(screen: Screen): Seat | null {
  switch (screen.kind) {
    case "dealing":
      return screen.playerSeat;
    case "discard":
      return screen.deal.playerSeat;
    case "pegging":
    case "retry-policy":
    case "complete":
      return screen.hand.playerSeat;
    default:
      return null;
  }
}

// The deal passes across the table, so only a visit's first hand draws a seat.
export const seatAfter = (last: Seat | null): Seat => {
  if (last !== null) {
    return otherSeat(last);
  }
  return randomCribRole(Math.random) === CribRole.Dealer ? DEALER : PONE;
};

export const seatLabel = (seat: Seat) => (seat === DEALER ? "dealer" : "pone");

export const ignorePlayEvent = () => null;
