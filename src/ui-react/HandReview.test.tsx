import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import * as cribLoader from "../game/expectedCribPointsTableLoader";
import * as playLoader from "../game/expectedPlayPointsTableLoader";
import type { BotHandResult, BotShardLookup } from "../game/botHand";
import { DEALER, PONE } from "../game/pegging";
import {
  FIRST_CHOICE,
  SECOND_CHOICE,
  costedNeverShard,
  costedShard,
  firstMenu,
  leadingHand,
  playedHand,
  policyRow,
  policyShardAt,
  reviewedHand,
  secondMenu,
} from "../game/botHand.test.common";
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import {
  expectedCribPointsTable,
  expectedPlayPointsTable,
} from "../analysis/analysis.test.common";
import { HandReview } from "./HandReview";
import type { PolicyShard } from "../game/pegPolicyShard";
import { SortOrder } from "../ui/SortOrder";
import { setCribUncertaintySync } from "../game/cribUncertaintyLoader";
import { setPlayUncertaintySync } from "../game/playUncertaintyLoader";

type Sidecars = "shipped" | "unreadable";

const shard = policyShardAt([
  [FIRST_CHOICE, policyRow(firstMenu, [0, 3, 200, 797])],
  [SECOND_CHOICE, policyRow(secondMenu, [250, 750])],
]);
const neverShard = policyShardAt([
  [FIRST_CHOICE, policyRow(firstMenu, [1000, 0, 0, 0])],
  [SECOND_CHOICE, policyRow(secondMenu, [500, 500])],
]);

const mount = (
  lookup: BotShardLookup = () => shard,
  {
    hand = reviewedHand,
    hasTables = true,
    sortOrder = SortOrder.Descending,
    sidecars = "unreadable",
  }: {
    readonly hand?: BotHandResult;
    readonly hasTables?: boolean;
    readonly sidecars?: Sidecars;
    readonly sortOrder?: SortOrder;
  } = {},
) => {
  cribLoader.setTableSync(hasTables ? expectedCribPointsTable : null);
  playLoader.setTableSync(hasTables ? expectedPlayPointsTable : null);
  // An unreadable document leaves the exact loss; null reads the shipped one.
  // The first wait loads the tables, which can take over a second on a busy machine.
  configure({ asyncUtilTimeout: 8000 });
  const document = sidecars === "unreadable" ? {} : null;
  setCribUncertaintySync(document);
  setPlayUncertaintySync(document);
  return render(
    <HandReview
      hand={hand}
      lookup={lookup}
      sortOrder={sortOrder}
    />,
  );
};

const bestThrown = playedHand({
  discard: "AC,AD",
  keeps: ["5C,5D,QC,QH", "8C,9C,9S,JC"],
  playerSeat: DEALER,
  plays: "QC,JC,QH,8C,5C,9C,5D,9S",
});
const forcedHand = playedHand({
  discard: "AC,AD",
  keeps: ["5C,5D,QC,QH", "9C,9D,9H,9S"],
  playerSeat: DEALER,
  plays: "QC,9C,QH,9D,5C,9H,5D,9S",
});

const summary = () => document.querySelector("summary")!;
const summaryText = (text: string) =>
  screen.findByText(
    (_, node) => node === summary() && node.textContent === text,
  );
const pegging = () => screen.getByRole("region", { name: "Pegging choices" });
const neverMark = () => screen.findByText("The bot never makes this play.");
const chipsIn = (name: string) =>
  within(pegging())
    .getAllByRole("list", { name })
    .map((menu) =>
      within(menu)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    );

describe("post-hand review", () => {
  it("speaks a tiny loss in words and names the better discard", async () => {
    mount();

    await expect(
      summaryText(
        "Review: discard lost < 0.01less than 0.01 points, pegged as the bot might",
      ),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Discard" })).toHaveTextContent(
      /You threw 9♠ A♦Best by the app.s tables: A♦ A♣/u,
    );
    expect(
      screen.getByRole("group", { name: /^Sub-optimal: less than 0\.01/u }),
    ).toBeInTheDocument();
  });

  it("waits for the noise figures, then calls the same loss noise", async () => {
    mount(() => shard, { sidecars: "shipped" });

    expect(summary()).toHaveTextContent("checking discard, checking pegging");
    await expect(
      summaryText("Review: discard within noise, pegged as the bot might"),
    ).resolves.toBeInTheDocument();
  });

  it("keeps the order of the deal in both discards", async () => {
    mount(() => policyShardAt([]), {
      hand: playedHand({
        deal: "AD,2C,2D,3C,4C,10C",
        discard: "2D,AD",
        keeps: ["2C,3C,4C,10C", "8C,9C,QC,KC"],
        playerSeat: PONE,
        plays: "10C,KC,4C,3C,2C,QC,9C,8C",
      }),
      sortOrder: SortOrder.DealOrder,
    });

    await screen.findByText(/^Percentages are/u);

    expect(screen.getByRole("region", { name: "Discard" })).toHaveTextContent(
      /You threw A♦ 2♦Best by the app.s tables: A♦ 10♣/u,
    );
  });

  it("grades a pone's discard as pone", async () => {
    mount(() => null, { hand: leadingHand });

    await expect(
      summaryText(
        "Review: discard lost 1.631.63 points, pegging not available",
      ),
    ).resolves.toBeInTheDocument();
  });

  it("shows no better discard when the best was thrown", async () => {
    mount(() => shard, { hand: bestThrown });

    await expect(screen.findByText(/^Optimal, /u)).resolves.toBeInTheDocument();
    expect(summary()).toHaveTextContent("Review: best discard, ");
    expect(screen.queryByText(/Best by the app/u)).toBeNull();
  });

  it("says when the discard cannot be compared", async () => {
    mount(() => shard, { hasTables: false });

    await expect(
      summaryText("Review: discard not available, pegged as the bot might"),
    ).resolves.toBeInTheDocument();
  });

  it("lists each choice with the policy's most frequent play first", async () => {
    mount();

    await screen.findByText(/^Percentages are/u);

    expect(chipsIn("How often the bot plays each")).toStrictEqual([
      ["J: 80%", "9: 20%", "8: <1%less than 1%", "A: 0%"],
      ["9: 75%", "8: 25%"],
    ]);
    expect(pegging()).toHaveTextContent(/At Q♣ \(count 10\), you played J♣/u);
    expect(pegging()).toHaveTextContent(/At 5♣ \(count 5\), you played 8♣/u);
    expect(pegging()).not.toHaveTextContent(/never makes this play/u);
    expect(pegging()).toHaveTextContent(
      /not a cost in points\. Costs are not available for this hand\.$/u,
    );
  });

  it("shows no number where the file has no costs", async () => {
    mount();

    await screen.findByText(/^Percentages are/u);

    expect(pegging()).not.toHaveTextContent(
      /0\.00|pegging margin|Best play|Level with/u,
    );
  });

  it("shows what each card costs, cheapest first, with the bot's share", async () => {
    mount(() => costedShard([0, 3, 200, 797], [2060, 31, 0, 4]));

    await screen.findByText(/^A cost is the pegging margin/u);

    expect(
      chipsIn("Points each costs, then how often the bot plays it"),
    ).toStrictEqual([
      [
        "9: 0.00, 20%",
        "J: 0.04, 80%",
        "8: 0.31, <1%less than 1%",
        "A: 20.60, 0%",
      ],
      ["9: 0.00, 75%", "8: 0.18, 25%"],
    ]);
    expect(pegging()).toHaveTextContent(
      /you played J♣Close call \(0\.04\).*you played 8♣Probably worse \(0\.18\)/u,
    );
    expect(pegging()).not.toHaveTextContent(/not available/u);
    expect(summary()).toHaveTextContent(/, pegging lost 0\.22$/u);
  });

  it("puts the bot's favorite first among cards level with the best", async () => {
    mount(() => costedShard([0, 300, 200, 500], [9, 9, 0, 0]));

    await screen.findByText("Level with the best (0.00)");

    expect(
      chipsIn("Points each costs, then how often the bot plays it")[0],
    ).toStrictEqual([
      "J: 0.00, 50%",
      "9: 0.00, 20%",
      "8: 0.09, 30%",
      "A: 0.09, 0%",
    ]);
  });

  it("says what a cost leaves out and how it can mislead", async () => {
    mount(() => costedNeverShard);

    const note = await screen.findByText(/^A cost is the pegging margin/u);

    expect(note).toHaveTextContent(/\(your points minus the bot.s\)/u);
    expect(note).toHaveTextContent(/if you then play as well as possible/u);
    expect(note).toHaveTextContent(/leaves out your discards and the starter/u);
    expect(note).toHaveTextContent(
      /a play the bot never makes can look cheaper.*lost. adds up the costs of your plays/u,
    );
    expect(screen.getByText("9: 0.00").closest("[aria-hidden]")).toBeNull();
  });

  it("still rates by cost after a play the bot never makes", async () => {
    mount(() => costedNeverShard);

    await expect(neverMark()).resolves.toBeInTheDocument();
    expect(chipsIn("Points each costs")).toStrictEqual([
      ["9: 0.00", "8: 0.18"],
    ]);
    expect(pegging()).not.toHaveTextContent(/Not rated/u);
    expect(pegging()).toHaveTextContent(
      /never makes, percentages are left out\.$/u,
    );
  });

  it("speaks a rare play's share in words", async () => {
    mount();

    const spoken = await screen.findByText("less than 1%");

    expect(spoken.closest("[aria-hidden]")).toBeNull();
    expect(screen.getByText("<1%")).toHaveAttribute("aria-hidden", "true");
  });

  it("marks a play the bot never makes and rates nothing after it", async () => {
    mount(() => neverShard);

    await expect(neverMark()).resolves.toBeInTheDocument();
    expect(summary()).toHaveTextContent("1 play the bot never makes");
    expect(pegging()).toHaveTextContent(
      "At 5♣ (count 5), you played 8♣Not rated: it follows a play the bot never makes.",
    );
  });

  it("says when a play has no policy entry", async () => {
    mount(() => policyShardAt([]), { hand: leadingHand });

    await expect(
      screen.findAllByText("Not rated: the bot's policy has no entry here."),
    ).resolves.toHaveLength(3);

    const spoken = pegging().cloneNode(true) as HTMLElement;
    spoken.querySelectorAll("[aria-hidden]").forEach((node) => node.remove());

    expect(spoken).toHaveTextContent(
      /You led 10♣.*At 10♣ K♣ \(count 20\), you played 4♣.*At 10♣ K♣ 4♣ \(count 24\), you played 3♣/u,
    );
    expect(summary()).toHaveTextContent("some plays not rated");
  });

  it("does not call a hand rated when only its first play is", async () => {
    mount(() =>
      policyShardAt([[FIRST_CHOICE, policyRow(firstMenu, [0, 3, 200, 797])]]),
    );

    await expect(
      screen.findByText(/^Not rated: /u),
    ).resolves.toBeInTheDocument();
    expect(summary()).toHaveTextContent("some plays not rated");
  });

  it("says when every play was forced", async () => {
    mount(() => null, { hand: forcedHand });

    await expect(
      screen.findByText("Each of your plays was forced."),
    ).resolves.toBeInTheDocument();
    expect(summary()).toHaveTextContent("no pegging choices");
  });

  it("retries a policy that could not be read and keeps keyboard focus", async () => {
    const lookup = jest
      .fn<BotShardLookup>()
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(shard);
    mount(lookup);

    const retry = await screen.findByRole("button", { name: "Try again" });

    expect(summary()).toHaveTextContent("pegging not available");
    expect(retry).toHaveAccessibleDescription(
      /^The bot.s policy is not available\.$/u,
    );

    retry.focus();
    fireEvent.click(retry);
    const secondRetry = await screen.findByRole("button", {
      name: "Try again",
    });

    expect(secondRetry).toHaveFocus();

    fireEvent.click(secondRetry);
    await screen.findByText(/^Percentages are/u);

    expect(pegging()).toHaveFocus();
    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it("ignores a policy that arrives after the hand is gone", async () => {
    let arrive: (value: PolicyShard | null) => void = () => null;
    const pending = new Promise<PolicyShard | null>((resolve) => {
      arrive = resolve;
    });
    const view = mount(() => pending);
    view.rerender(
      <HandReview
        hand={forcedHand}
        lookup={() => null}
        sortOrder={SortOrder.Descending}
      />,
    );
    await screen.findByText("Each of your plays was forced.");
    await act(async () => {
      arrive(neverShard);
      // A timer runs after every step of the late review's promise chain.
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(summary()).toHaveTextContent("no pegging choices");
  });
});
