/* jscpd:ignore-start */
import { botHandDeal, botShard } from "../game/botHand.test.common";
import {
  button,
  click,
  countedRowText,
  cut,
  cutAtQueen,
  finishDealerPegging,
  openDeal,
  openDealerPegging,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { readStoredSortOrder, storeSortOrder } from "../ui/sortOrderPreference";
import { render, screen, within } from "@testing-library/react";
import { PlayBotHand } from "./PlayBotHand";
import { SortOrder } from "../ui/SortOrder";
import { TrainerEntry } from "./TrainerEntry";
import { dealBotHand } from "../game/botHandDeal";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

const mountSorted = (initialSortOrder: SortOrder | null = null) =>
  render(
    <PlayBotHand
      deal={() => Promise.resolve(botHandDeal)}
      initialSortOrder={initialSortOrder}
      lookupShard={() => botShard}
      playerSeat={botHandDeal.playerSeat}
    />,
  );

const cardNames = (group: string) =>
  within(screen.getByRole("group", { name: group }))
    .getAllByRole("button")
    .map((card) => card.getAttribute("aria-label")?.replace(/^\w+ /u, ""));

const sortRadio = (name: string): HTMLInputElement =>
  screen.getByRole("radio", { name });

const dealtDescending = [
  "K of hearts",
  "K of clubs",
  "J of hearts",
  "6 of hearts",
  "3 of hearts",
  "2 of hearts",
];

// The dealer's hand, the bot's and the crib, without the scores after them.
const countedCards = () =>
  countedRowText(screen.getByRole("region", { name: "Hand complete" }))
    .slice(0, 3)
    .map((row) => row?.replace(/^[^:]*: /u, "").replace(/ for .*$/u, ""));

// The starter follows the sorted cards even where its rank would sort among them.
const countedAscending = ["5♣ 5♦ 9♣ Q♣", "6♥ J♥ K♣ K♥", "2♥ 3♥ 4♥ 8♥"].map(
  (cards) => `${cards} with starter Q of hearts + Q♥`,
);

const sortFromFocus = (name: string) => {
  const radio = sortRadio(name);
  radio.focus();
  radio.click();
  return radio;
};

const openSortedPegging = async () => {
  localStorage.clear();
  mountSorted();
  await openDealerPegging();
};

const finishHand = async () => {
  click("Play K of hearts");
  await finishDealerPegging();
};

describe("play a hand sort order", () => {
  it.each([
    { expected: dealtDescending, name: "Descending" },
    {
      expected: [
        "2 of hearts",
        "3 of hearts",
        "6 of hearts",
        "J of hearts",
        "K of clubs",
        "K of hearts",
      ],
      name: "Ascending",
    },
    {
      expected: [
        "K of clubs",
        "K of hearts",
        "6 of hearts",
        "J of hearts",
        "2 of hearts",
        "3 of hearts",
      ],
      name: "DealOrder",
    },
  ])("lays the dealt six out $name", async ({ expected, name }) => {
    localStorage.clear();
    mountSorted();
    await openDeal();

    click("Discard 2 of hearts");
    sortRadio(name).click();

    expect({
      cards: cardNames("Your deal"),
      stillSelected: button("Discard 2 of hearts").getAttribute("aria-pressed"),
    }).toStrictEqual({ cards: expected, stillSelected: "true" });
  });

  it("keeps focus on the sort control when the first card changes", async () => {
    localStorage.clear();
    mountSorted();
    await openDeal();
    const ascending = sortFromFocus("Ascending");

    expect(document.activeElement).toBe(ascending);
  });

  it("orders the cards held during pegging without another random draw", async () => {
    localStorage.clear();
    using random = cutAtQueen();
    mountSorted();
    await openDeal();
    cut();
    await screen.findByText(/^Your play\. Count 10\./u);

    sortRadio("Ascending").click();

    expect({
      cards: cardNames("Your remaining cards"),
      drawCount: random.mock.calls.length,
    }).toStrictEqual({
      cards: ["6 of hearts", "J of hearts", "K of clubs", "K of hearts"],
      drawCount: 1,
    });
  });

  it.each([
    { initial: null, stored: SortOrder.Ascending, title: "saved choice" },
    {
      initial: SortOrder.Ascending,
      stored: SortOrder.DealOrder,
      title: "address over the saved choice",
    },
  ])("opens with the $title", async ({ initial, stored }) => {
    localStorage.clear();
    storeSortOrder(stored);
    mountSorted(initial);

    await openDeal();

    expect(sortRadio("Ascending").checked).toBe(true);
  });

  it("carries a choice made in play back to the trainer", async () => {
    localStorage.clear();
    window.history.replaceState(null, "", "/?play=1&sort=descending");
    jest.mocked(dealBotHand).mockResolvedValue(botHandDeal);
    render(
      <TrainerEntry
        generateRandomNumber={() => 0}
        initialSortOrder={SortOrder.Descending}
        loadGoogleAnalytics={jest.fn()}
        trackEvent={jest.fn()}
      />,
    );
    await screen.findByRole("button", { name: "Deal" });
    await openDeal();

    sortRadio("Ascending").click();
    const addressInPlay = window.location.search;
    click("Back to trainer");

    expect({
      addressInPlay,
      checked: sortRadio("Ascending").checked,
      stored: readStoredSortOrder(),
    }).toStrictEqual({
      addressInPlay: "?play=1&sort=descending",
      checked: true,
      stored: SortOrder.Ascending,
    });
  });

  it("keeps the chosen order in the counted hands and crib", async () => {
    using random = cutAtQueen();
    await openSortedPegging();
    sortRadio("Ascending").click();

    await finishHand();

    expect([countedCards(), random.mock.calls.length]).toStrictEqual([
      countedAscending,
      1,
    ]);
  });

  it("re-sorts from the hand complete view without moving focus", async () => {
    using random = cutAtQueen();
    await openSortedPegging();
    await finishHand();

    const ascending = sortFromFocus("Ascending");

    expect({
      cards: countedCards(),
      draws: random.mock.calls.length,
      focused: document.activeElement === ascending,
    }).toStrictEqual({ cards: countedAscending, draws: 1, focused: true });
  });
});
