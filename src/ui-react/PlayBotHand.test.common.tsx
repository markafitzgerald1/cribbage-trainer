/* jscpd:ignore-start */
import { type BotHandDeal, dealBotHand } from "../game/botHandDeal";
import { DEALER, GO, PONE, RESET, historyKey } from "../game/pegging";
import {
  POLICY_DENOMINATOR,
  type PolicyRow,
  type PolicyShard,
} from "../game/pegPolicyShard";
import { Rank, parseHand } from "../game/Card";
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  botHandDeal,
  emptyBotShard,
  policyShardFromRows,
} from "../game/botHand.test.common";
import { type BotShardLookup } from "../game/botHand";
import { PlayBotHand } from "./PlayBotHand";
import type { PlayEvent } from "../ui/trackEvent";
import { STATUS_DELAY_MS } from "./useSettledStatus";
import { jest } from "@jest/globals";
import { mine } from "./PlayBotHand.module.css";
/* jscpd:ignore-end */

export const button = (name: string): HTMLButtonElement =>
  screen.getByRole("button", { name });

export const hasButtonFocus = (name: string, description: string) =>
  document.activeElement === screen.getByRole("button", { description, name });

export const click = (name: string) => fireEvent.click(button(name));

export const listItemText = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);

// Each counted row reads as its summary, without the breakdown it expands to.
export const countedRowText = (result: HTMLElement) =>
  [...result.querySelector("ul")!.children].map(
    (row) => (row.querySelector("summary") ?? row).textContent,
  );

export const scoreSummaryText = (result: HTMLElement) =>
  [...result.querySelector("div")!.children].map((card) => card.textContent);

export const historyText = () =>
  listItemText(screen.getByRole("list", { name: "Pegging history" }));

// Null when any of the row's text is hidden from screen readers.
export const starterRowText = () => {
  const row = screen.getByText("Starter (cut)").parentElement?.parentElement;
  const hidden =
    row?.closest("[aria-hidden]") ??
    row?.querySelector("[aria-hidden]:not(svg)");
  return hidden ? null : row?.textContent;
};

const scoreLine = () =>
  screen.getByRole("list", { name: "Pegging history" }).parentElement
    ?.nextElementSibling;

export const scoreLineText = () => scoreLine()?.textContent ?? null;

export const scoreLineIsMine = () => scoreLine()?.classList.contains(mine);

export const scoredCards = () =>
  within(screen.getByRole("list", { name: "Pegging history" }))
    .queryAllByRole("button")
    .map((card) => String(card.getAttribute("aria-label")))
    .filter((label) => label.includes(" for "));

export const cut = () => {
  click("Discard 2 of hearts");
  click("Discard 3 of hearts");
  click("Discard and cut");
};

export const cutAtQueen = () =>
  jest.spyOn(Math, "random").mockReturnValue(26.5 / 40);

export const recordPlayEvents = () =>
  jest.fn<(name: PlayEvent[0], parameters: PlayEvent[1]) => void>();

export const singlePickRow = (
  ranks: readonly Rank[],
  pick: Rank,
): PolicyRow => ({
  costs: null,
  counts: ranks.map((rank) => (rank === pick ? POLICY_DENOMINATOR : 0)),
  ranks,
  supported: true,
});

// A bot whose policy arrives only when the test sends it.
export const slowBot = () => {
  let send: (shard: PolicyShard | null) => void = () => null;
  return {
    answer: (shard: PolicyShard | null) => send(shard),
    lookup: () =>
      new Promise<PolicyShard | null>((resolve) => {
        send = resolve;
      }),
  };
};

// Takes over the clock until the caller's block ends.
export const fakeClock = () => {
  jest.useFakeTimers();
  return {
    elapse: (milliseconds: number) =>
      act(async () => {
        await jest.advanceTimersByTimeAsync(milliseconds);
      }),
    [Symbol.dispose]: () => {
      jest.useRealTimers();
    },
  };
};

// Long enough for any announcement still waiting to be written.
export const settleStatus = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, STATUS_DELAY_MS * 2);
      }),
  );

export const mountPlayBotHand = (
  lookupShard: BotShardLookup,
  playerSeat: BotHandDeal["playerSeat"] = DEALER,
  deal: typeof dealBotHand = () =>
    Promise.resolve({ ...botHandDeal, playerSeat }),
) =>
  render(
    <PlayBotHand
      deal={deal}
      lookupShard={lookupShard}
      playerSeat={playerSeat}
    />,
  );

export const mountCustomBotHandDeal = (
  lookupShard: BotShardLookup,
  deal: BotHandDeal,
) =>
  mountPlayBotHand(lookupShard, deal.playerSeat, () => Promise.resolve(deal));

export const mountReportedHand = (
  lookupShard: BotShardLookup,
  deal: BotHandDeal,
) => {
  const reportEvent = recordPlayEvents();
  render(
    <PlayBotHand
      deal={() => Promise.resolve(deal)}
      lookupShard={lookupShard}
      playerSeat={deal.playerSeat}
      reportEvent={(...[name, parameters]) => reportEvent(name, parameters)}
    />,
  );
  return reportEvent;
};

export const openDeal = async () => {
  // The status is written late, which eats half of the default one-second wait.
  configure({ asyncUtilTimeout: 5000 });
  click("Deal");
  await screen.findByRole("group", { name: "Your deal" });
};

export const openDealerPegging = async () => {
  await openDeal();
  cut();
  return screen.findByText(/Your play\. Count 10\./u);
};

export const finishDealerPegging = async () => {
  await screen.findByText(/Your play\. Count 25\./u);
  click("Play 6 of hearts");
  await screen.findByText(/Your play\. Count 9\. Pegging: you 2, bot 0\./u);
  click("Play K of clubs");
  await screen.findByText(/Your play\. Count 0\. Pegging: you 2, bot 1\./u);
  click("Play J of hearts");
  return screen.findByRole("region", { name: "Hand complete" });
};

export const playToPoneResetFailure = async () => {
  await openDeal();
  cut();
  click("Play 10 of clubs");
  await screen.findByText(/Your play\. Count 20\./u);
  click("Play 4 of clubs");
  await screen.findByText(/Your play\. Count 24\./u);
  click("Play 3 of clubs");
  await screen.findByText(/Your play\. Count 27\./u);
  click("Play 2 of clubs");
  await screen.findByRole("alert");
  return screen.getByRole("status");
};

export const mountPoneHandWithRejectedLookup = () => {
  const deal: BotHandDeal = {
    ...botHandDeal,
    botKeep: parseHand("8C,9C,QC,KC"),
    playerCards: parseHand("2C,3C,4C,10C,2H,3H"),
    playerSeat: PONE,
  };
  const throughReset = [
    Rank.TEN,
    Rank.KING,
    Rank.FOUR,
    GO,
    Rank.THREE,
    GO,
    Rank.TWO,
    GO,
    GO,
    RESET,
  ] as const;
  const policyRows = new Map([
    [
      historyKey([Rank.TEN]),
      singlePickRow([Rank.EIGHT, Rank.NINE, Rank.QUEEN, Rank.KING], Rank.KING),
    ],
    [
      historyKey(throughReset),
      singlePickRow([Rank.EIGHT, Rank.NINE, Rank.QUEEN], Rank.QUEEN),
    ],
    [
      historyKey([...throughReset, Rank.QUEEN, GO]),
      singlePickRow([Rank.EIGHT, Rank.NINE], Rank.NINE),
    ],
  ]);
  const shard = policyShardFromRows(policyRows);
  const lookup = jest
    .fn<BotShardLookup>()
    .mockReturnValue(shard)
    .mockReturnValueOnce(shard)
    .mockRejectedValueOnce(new Error("shard failure"))
    .mockReturnValueOnce(shard)
    .mockReturnValueOnce(emptyBotShard);
  return mountReportedHand(lookup, deal);
};
