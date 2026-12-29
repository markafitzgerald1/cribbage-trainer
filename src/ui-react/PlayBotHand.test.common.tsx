import { type BotHandDeal, dealBotHand } from "../game/botHandDeal";
import { POLICY_DENOMINATOR, type PolicyRow } from "../game/pegPolicyShard";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { type BotShardLookup } from "../game/botHand";
import { DEALER } from "../game/pegging";
import { PlayBotHand } from "./PlayBotHand";
import type { PlayEvent } from "../ui/trackEvent";
import { type Rank } from "../game/Card";
import { botHandDeal } from "../game/botHand.test.common";
import { jest } from "@jest/globals";
import { mine } from "./PlayBotHand.module.css";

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

export const historyText = () =>
  listItemText(screen.getByRole("list", { name: "Pegging history" }));

// Null when any of the row's text is hidden from screen readers.
export const starterRowText = () => {
  const row = screen.getByText("Starter").parentElement;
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
  click("Deal");
  await screen.findByRole("group", { name: "Your deal" });
};

export const openDealerPegging = async () => {
  await openDeal();
  cut();
  return screen.findByText(/^Your play\. Count 10\./u);
};

export const finishDealerPegging = async () => {
  await screen.findByText(/^Your play\. Count 25\./u);
  click("Play 6 of hearts");
  await screen.findByText(/^Your play\. Count 9\. Pegging: you 2, bot 0\./u);
  click("Play K of clubs");
  await screen.findByText(/^Your play\. Count 0\. Pegging: you 2, bot 1\./u);
  click("Play J of hearts");
  return screen.findByRole("region", { name: "Hand complete" });
};

export const playToPoneResetFailure = async () => {
  await openDeal();
  cut();
  click("Play 10 of clubs");
  await screen.findByText(/^Your play\. Count 20\./u);
  click("Play 4 of clubs");
  await screen.findByText(/^Your play\. Count 24\./u);
  click("Play 3 of clubs");
  await screen.findByText(/^Your play\. Count 27\./u);
  click("Play 2 of clubs");
  await screen.findByRole("alert");
  return screen.getByRole("status");
};
