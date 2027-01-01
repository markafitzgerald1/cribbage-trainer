import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import { DEALER, PONE } from "../game/pegging";
import { botShard, lossShard } from "../game/botHand.test.common";
import {
  click,
  cut,
  finishDealerPegging,
  mountPlayBotHand,
  openDealerPegging,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, within } from "@testing-library/react";
import type { BotShardLookup } from "../game/botHand";
import type { PolicyShard } from "../game/pegPolicyShard";

jest.mock("../game/botHandDeal");

const KING_LOST = "Lost 0.75 points playing K of hearts: show in analysis";
const markerNames = /^Lost .*: show in analysis$/u;
const kingCostsMost = lossShard([0, 0, 75], [0, 0]);

const playHand = async () => {
  await openDealerPegging();
  click("Play K of hearts");
  return finishDealerPegging();
};

const playReviewedBy = async (
  review: () => PolicyShard | null | Promise<PolicyShard>,
) => {
  const lookup: BotShardLookup = (seat) =>
    seat === PONE ? botShard : review();
  mountPlayBotHand(lookup, DEALER);
  await playHand();
};

const markers = () => screen.queryAllByRole("button", { name: markerNames });

const history = () => screen.getByRole("list", { name: "Pegging history" });

describe("pegging losses under the played cards", () => {
  it("marks only the player's own play that lost points, below that card", async () => {
    await playReviewedBy(() => kingCostsMost);

    const marker = await screen.findByRole("button", { name: KING_LOST });
    const item = marker.closest("li") as HTMLElement;

    expect(marker).toHaveTextContent(/^−0\.75$/u);
    expect(within(item).getByRole("button", { name: /^K of hearts: /u })).toBe(
      marker.previousElementSibling,
    );
    expect(markers()).toStrictEqual([marker]);
  });

  it("marks nothing when every play was the best one", async () => {
    await playReviewedBy(() => lossShard([0, 0, 0], [0, 0]));
    await screen.findByText(/^Analysis: .*level with the best$/u);

    expect(markers()).toStrictEqual([]);
  });

  it("marks nothing while the policy is still loading", async () => {
    await playReviewedBy(() => new Promise<PolicyShard>(jest.fn()));

    expect(screen.getByText(/checking pegging$/u)).toBeInTheDocument();
    expect(markers()).toStrictEqual([]);
  });

  it("marks nothing until a failed policy is retried and read", async () => {
    let shard: PolicyShard | null = null;
    await playReviewedBy(() => shard);
    await screen.findByText(/pegging not available$/u);

    expect(markers()).toStrictEqual([]);

    shard = kingCostsMost;
    fireEvent.click(
      screen.getByRole("button", { hidden: true, name: "Try again" }),
    );

    await expect(
      screen.findByRole("button", { name: KING_LOST }),
    ).resolves.toBeInTheDocument();
  });

  it("opens that decision in the closed analysis and focuses it", async () => {
    await playReviewedBy(() => lossShard([0, 0, 75], [0, 40]));
    const marker = await screen.findByRole("button", { name: KING_LOST });
    const analysis = screen.getByText(/^Analysis: /u).closest("details");
    const rows = [...(analysis as Element).querySelectorAll("li > details")];
    const scroll = jest.fn();
    (rows[0] as Element).querySelector("summary")!.scrollIntoView = scroll;

    expect(analysis).not.toHaveAttribute("open");

    fireEvent.click(marker);

    expect(analysis).toHaveAttribute("open");
    expect(rows.map((row) => row.hasAttribute("open"))).toStrictEqual([
      true,
      false,
    ]);
    expect(rows[0]!.querySelector("summary")).toHaveFocus();
    expect(scroll).toHaveBeenCalledWith({ block: "start" });
  });

  it("drops the markers when the next hand is dealt", async () => {
    await playReviewedBy(() => kingCostsMost);
    await screen.findByRole("button", { name: KING_LOST });

    click("Deal");
    await screen.findByRole("group", { name: "Your deal" });
    cut();
    await screen.findByText(/^Your play\. Count 10\./u);
    click("Play K of hearts");

    expect(history()).toHaveTextContent("You played K");
    expect(markers()).toStrictEqual([]);
  });
});
