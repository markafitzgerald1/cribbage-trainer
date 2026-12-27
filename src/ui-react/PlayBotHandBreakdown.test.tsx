import "@testing-library/jest-dom/jest-globals";
import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import { DEALER, PONE, type Seat } from "../game/pegging";
import { cribPoints, handPoints } from "../game/handPoints";
import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { BotHandResult } from "../game/botHand";
import { SortOrder } from "../ui/SortOrder";
import { parseCard } from "../game/Card";
import { renderCounting } from "./playBotHandCounting";

const cards = (specifier: string) => specifier.split(",").map(parseCard);

const starter = parseCard("5C");
const keeps = [cards("2D,4D,6D,8D"), cards("5H,5S,5D,JC")] as const;
const crib = cards("AS,2S,3S,9H");
const hand = {
  crib,
  cribScore: cribPoints([...crib, starter]),
  handScores: [
    handPoints([...keeps[0], starter]),
    handPoints([...keeps[1], starter]),
  ],
  heels: 0,
  keeps,
  pegging: { points: [1, 2] },
  playerSeat: DEALER,
  starter,
  totals: [0, 0],
} as unknown as BotHandResult;

// What a screen reader reaches, in order, without the rows' own breakdowns.
const readableRows = (panel: HTMLElement) =>
  within(panel)
    .getAllByRole("listitem")
    .filter((item) => item.parentElement?.parentElement === panel)
    .map((item) => item.textContent.split(":").at(0));

const openRow = (name: RegExp) => {
  const summary = screen.getByText(name, { selector: "summary" });
  fireEvent.click(summary);
  return summary.closest<HTMLDetailsElement>("details")!;
};

const closedRowsWithout = (selector: string) =>
  [...document.querySelectorAll("summary")].map((row) => {
    const copy = row.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(selector).forEach((unread) => {
      unread.remove();
    });
    return copy.textContent.replace(/\s+/gu, " ");
  });

const outlinedInClosedRows = () =>
  [...document.querySelectorAll(`summary .${classes.starter}`)].map(
    (card) => card.textContent,
  );

const botScoreLines = (
  dealt: string,
  cutCard: string,
  sortOrder: SortOrder,
) => {
  const keep = cards(dealt);
  const cut = parseCard(cutCard);
  render(
    renderCounting(
      {
        ...hand,
        handScores: [handPoints([...keep, cut]), hand.handScores[1]],
        // Shares no card with any hand or cut these scenarios deal.
        keeps: [keep, cards("7H,8C,9H,KH")],
        starter: cut,
      },
      sortOrder,
    ),
  );
  return within(openRow(/^Bot \(pone\)/u))
    .getAllByRole("listitem")
    .map((item) => item.textContent);
};

const shownPoints = (row: HTMLElement) =>
  within(row)
    .getAllByRole("listitem")
    .map((item) => Number(/(?<= for )\d+/u.exec(item.textContent)![0]));

describe("play a hand score breakdown", () => {
  it.each([
    { name: /^You \(dealer\)/u, part: /^(?:, )?Hand 29$/u, total: 29 },
    {
      name: /^Bot \(pone\)/u,
      part: new RegExp(
        `^(?:, )?Hand ${handPoints([...keeps[0], starter]).total}$`,
        "u",
      ),
      total: handPoints([...keeps[0], starter]).total,
    },
    {
      name: /^Dealer crib/u,
      part: new RegExp(
        `^(?:, )?Crib ${cribPoints([...crib, starter]).total}$`,
        "u",
      ),
      total: cribPoints([...crib, starter]).total,
    },
  ])("shows parts that add up to $total", ({ name, part, total }) => {
    render(renderCounting(hand, SortOrder.DealOrder));

    const row = openRow(name);

    expect({
      open: row.open,
      shown: screen
        .getAllByText((_, node) => part.test(String(node?.textContent)))
        .some((node) => node.closest("summary") === null),
      sum: shownPoints(row).reduce((sum, points) => sum + points, 0),
    }).toStrictEqual({ open: true, shown: true, sum: total });
  });

  it.each([
    {
      botParts: "Bot points: Pegging 1, Hand 9.",
      heels: 2,
      playerSeat: DEALER,
      rows: ["Bot (pone)", "You (dealer)"],
      totals: ["You (dealer): 40.", "Bot (pone): 10."],
      values: ["40", "10"],
      youParts: "Your points: Pegging 2, Hand 29, Crib 7, Heels 2.",
    },
    {
      botParts: "Bot points: Pegging 2, Hand 29, Crib 7, Heels 2.",
      heels: 2,
      playerSeat: PONE,
      rows: ["You (pone)", "Bot (dealer)"],
      totals: ["You (pone): 10.", "Bot (dealer): 40."],
      values: ["10", "40"],
      youParts: "Your points: Pegging 1, Hand 9.",
    },
    {
      botParts: "Bot points: Pegging 1, Hand 9.",
      heels: 0,
      playerSeat: DEALER,
      rows: ["Bot (pone)", "You (dealer)"],
      totals: ["You (dealer): 38.", "Bot (pone): 10."],
      values: ["38", "10"],
      youParts: "Your points: Pegging 2, Hand 29, Crib 7.",
    },
  ])(
    "announces both totals first and nests breakdowns by seat (heels $heels, seat $playerSeat)",
    ({ botParts, heels, playerSeat, rows, totals, values, youParts }) => {
      render(
        renderCounting(
          {
            ...hand,
            cribScore: { ...hand.cribScore, total: 7 },
            handScores: [
              { ...hand.handScores[0], total: 9 },
              { ...hand.handScores[1], total: 29 },
            ],
            heels,
            playerSeat: playerSeat as Seat,
            totals: [10, 38 + heels],
          },
          SortOrder.Ascending,
          <p>The review</p>,
        ),
      );
      const panel = screen.getByRole("region", { name: "Hand complete" });
      const grid = panel.querySelector(`.${classes.scoreGrid}`)!;
      const summaryCards = [...grid.children];

      expect({
        cardClasses: summaryCards.map((card) => [
          card.classList.contains(classes.scoreTotal),
          card.classList.contains(classes.scoreParts),
          card.classList.contains(classes.mine),
        ]),
        cardText: summaryCards.map((card) => card.textContent),
        oldText: [
          within(panel).queryByText(/^Hand score:/u),
          within(panel).queryByText(/^Pegging:/u),
          within(panel).queryByText(/heels for/u),
        ],
        rows: readableRows(panel),
        totalValues: summaryCards
          .slice(0, 2)
          .map(
            (card) => card.querySelector(`.${classes.scoreValue}`)?.textContent,
          ),
      }).toStrictEqual({
        cardClasses: [
          [true, false, true],
          [true, false, false],
          [false, true, true],
          [false, true, false],
        ],
        cardText: [...totals, youParts, botParts],
        oldText: [null, null, null],
        rows: [...rows, "Dealer crib"],
        totalValues: values,
      });
      expect(panel.textContent).toMatch(
        new RegExp(
          `^Hand complete${totals.join("").replace(/[().]/gu, "\\$&")}.*Dealer crib.*The review$`,
          "u",
        ),
      );
    },
  );

  it.each([
    {
      marked: "5♣ starter",
      reader: "spoken",
      unread: '[aria-hidden="true"], [hidden]',
    },
    {
      marked: "5♣",
      reader: "shown",
      unread: `.${trainerClasses.visuallyHidden}`,
    },
  ])(
    "has the starter $reader once in each closed row, in its sorted place",
    ({ marked, unread }) => {
      render(renderCounting(hand, SortOrder.Ascending));

      expect(closedRowsWithout(unread)).toStrictEqual([
        `Bot (pone): 2♦ 4♦ ${marked} 6♦ 8♦`,
        `You (dealer): 5♦ 5♥ 5♠ ${marked} J♣`,
        `Dealer crib: A♠ 2♠ 3♠ ${marked} 9♥`,
      ]);
      expect(outlinedInClosedRows()).toStrictEqual(["5♣", "5♣", "5♣"]);
    },
  );

  it("puts the starter last in each closed row in deal order", () => {
    render(renderCounting(hand, SortOrder.DealOrder));

    expect(
      closedRowsWithout('[aria-hidden="true"]').map(
        (row) => /(?<=: ).+$/u.exec(row)![0],
      ),
    ).toStrictEqual([
      "2♦ 4♦ 6♦ 8♦ 5♣ starter",
      "5♥ 5♠ 5♦ J♣ 5♣ starter",
      "A♠ 2♠ 3♠ 9♥ 5♣ starter",
    ]);
  });

  it("names each score with its cards and names the starter", () => {
    render(renderCounting(hand, SortOrder.DealOrder));

    const items = within(openRow(/^You \(dealer\)/u))
      .getAllByRole("listitem")
      .map((item) => item.textContent);

    expect([
      items.at(0),
      items.find((item) => item.includes("starter")),
      items.at(-1),
    ]).toStrictEqual([
      "Fifteen for 2: 5♥ 5♠ 5♦",
      "Fifteen for 2: 5♥ 5♠ 5♣ starter",
      "Nobs for 1: J♣",
    ]);
  });

  it.each([
    { crib: "AS,2S,3S,9H", cut: "5C", keyed: true },
    { crib: "7D,8H,2S,2C", cut: "KD", keyed: false },
  ])("shows the starter key only when it scores: $keyed", (scenario) => {
    const dealt = cards(scenario.crib);
    const cut = parseCard(scenario.cut);
    render(
      renderCounting(
        {
          ...hand,
          crib: dealt,
          cribScore: cribPoints([...dealt, cut]),
          starter: cut,
        },
        SortOrder.DealOrder,
      ),
    );

    const row = openRow(/^Dealer crib/u);

    expect(within(row).queryByText(/Outlined: the starter/u) !== null).toBe(
      scenario.keyed,
    );
  });

  it("says so when the cards score nothing", () => {
    render(
      renderCounting(
        {
          ...hand,
          crib: cards("2D,4H,6S,8C"),
          cribScore: cribPoints(cards("2D,4H,6S,8C,QD")),
          starter: parseCard("QD"),
        },
        SortOrder.DealOrder,
      ),
    );

    expect(openRow(/^Dealer crib/u).textContent).toContain(
      "No points from these cards.",
    );
  });

  it.each([
    {
      expected: ["Run of 3 for 3: 3♠ 2♠ A♠", "9♥ 5♣ starter 3♠ 2♠ A♠"],
      order: SortOrder.Descending,
    },
    {
      expected: ["Run of 3 for 3: A♠ 2♠ 3♠", "A♠ 2♠ 3♠ 5♣ starter 9♥"],
      order: SortOrder.Ascending,
    },
  ])("lists cards in sort order $order", ({ expected, order }) => {
    render(renderCounting(hand, order));
    const row = openRow(/^Dealer crib/u);

    const run = within(row)
      .getAllByRole("listitem")
      .map((item) => item.textContent)
      .find((item) => item.startsWith("Run"));

    expect([
      run,
      /(?<=: ).+$/u.exec(row.querySelector("summary")!.textContent)![0],
    ]).toStrictEqual(expected);
  });

  it.each([
    {
      cut: "5S",
      expected: ["2♣ 2♠", "2♣ 2♦", "2♠ 2♦", "5♥ 5♠ starter"],
      order: SortOrder.DealOrder,
    },
    {
      cut: "5C",
      expected: ["2♣ 2♦", "2♣ 2♠", "2♦ 2♠", "5♥ 5♣ starter"],
      order: SortOrder.Ascending,
    },
    {
      cut: "5S",
      expected: ["5♥ 5♠ starter", "2♠ 2♦", "2♠ 2♣", "2♦ 2♣"],
      order: SortOrder.Descending,
    },
  ])("keeps pairs of one rank together in order $order", (scenario) => {
    expect(
      botScoreLines("2C,5H,2S,2D", scenario.cut, scenario.order),
    ).toStrictEqual(scenario.expected.map((pair) => `Pair for 2: ${pair}`));
  });

  it.each([
    {
      fifteens: ["10♦ 5♣", "10♠ 5♣", "Q♦ 5♣"],
      order: SortOrder.DealOrder,
      pair: "10♦ 10♠",
    },
    {
      fifteens: ["5♣ 10♦", "5♣ 10♠", "5♣ Q♦"],
      order: SortOrder.Ascending,
      pair: "10♦ 10♠",
    },
    {
      fifteens: ["Q♦ 5♣", "10♠ 5♣", "10♦ 5♣"],
      order: SortOrder.Descending,
      pair: "10♠ 10♦",
    },
  ])(
    "keeps fifteens of the same ranks together in order $order",
    (scenario) => {
      expect(
        botScoreLines("10D,QD,10S,5C", "4S", scenario.order),
      ).toStrictEqual([
        ...scenario.fifteens.map((fifteen) => `Fifteen for 2: ${fifteen}`),
        `Pair for 2: ${scenario.pair}`,
      ]);
    },
  );
});
