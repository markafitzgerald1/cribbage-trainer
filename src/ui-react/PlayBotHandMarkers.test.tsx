/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import { DEALER, PONE } from "../game/pegging";
import {
  act,
  configure,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { botShard, lossShard } from "../game/botHand.test.common";
import {
  click,
  cut,
  finishDealerPegging,
  mountPlayBotHand,
  openDealerPegging,
  settleStatus,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import type { BotShardLookup } from "../game/botHand";
import type { PolicyShard } from "../game/pegPolicyShard";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

const KING_LOST =
  "Lost 0.75 points playing K of hearts, the best was 6 or J: show in analysis";
const CLUBS_LOST =
  "Lost 0.01 points playing K of clubs, the best was J: show in analysis";
const markerNames = /^Lost .*: show in analysis$/u;
const JACK_LEVEL = "J was level with your play of K of clubs: show in analysis";
const BOTH_LEVEL =
  "6 and J were level with your play of K of hearts: show in analysis";
const levelNames = /level with your play/u;
const kingCostsMost = lossShard([0, 0, 75], [0, 0]);
const clubsIsOnlyBest = lossShard([0, 0, 75], [40, 0]);

const playHand = async () => {
  await openDealerPegging();
  click("Play K of hearts");
  return finishDealerPegging();
};

const playReviewedBy = async (
  review: () => PolicyShard | null | Promise<PolicyShard>,
) => {
  // The review can take over a second on a busy machine.
  configure({ asyncUtilTimeout: 8000 });
  const lookup: BotShardLookup = (seat) =>
    seat === PONE ? botShard : review();
  mountPlayBotHand(lookup, DEALER);
  await playHand();
};

const markers = () => screen.queryAllByRole("button", { name: markerNames });

const kingMarker = () => screen.findByRole("button", { name: KING_LOST });

const reviewedMarker = async (shard: PolicyShard = kingCostsMost) => {
  await playReviewedBy(() => shard);
  return kingMarker();
};

const history = () => screen.getByRole("list", { name: "Pegging history" });

const playedCard = (name: RegExp) =>
  within(history()).getByRole("button", { name });

describe("pegging losses under the played cards", () => {
  it("marks only the player's own play that lost points, below that card", async () => {
    const marker = await reviewedMarker();
    const item = marker.closest("li") as HTMLElement;

    expect(marker).toHaveTextContent(/^−0\.75best 6,J$/u);
    expect(within(item).getByRole("button", { name: /^K of hearts: /u })).toBe(
      marker.previousElementSibling,
    );
    expect(markers()).toStrictEqual([marker]);
  });

  it("marks nothing on a play that was the only best one", async () => {
    // The loss on the other play shows that the marks have arrived.
    const marker = await reviewedMarker(clubsIsOnlyBest);

    expect(
      screen.getAllByRole("button", { name: /show in analysis$/u }),
    ).toStrictEqual([marker]);
  });

  it("names the other rank level with a best play, and not with a loss", async () => {
    await reviewedMarker();
    const level = screen.getByRole("button", { name: levelNames });

    expect(level).toHaveAccessibleName(JACK_LEVEL);
    expect(level).toHaveTextContent(/^=J$/u);
  });

  it("leaves a dearer rank out of the level ones", async () => {
    await playReviewedBy(() => lossShard([0, 40, 0], [40, 0]));

    await expect(
      screen.findByRole("button", { name: levelNames }),
    ).resolves.toHaveTextContent(/^=6$/u);
  });

  it("names every other rank level with the play, and opens it", async () => {
    await playReviewedBy(() => lossShard([0, 0, 0], [40, 0]));
    const level = await screen.findByRole("button", { name: BOTH_LEVEL });

    expect(level).toHaveTextContent(/^=6,J$/u);

    fireEvent.click(level);

    expect(document.querySelector('[data-play="KH"]')).toHaveAttribute("open");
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

    await expect(kingMarker()).resolves.toBeInTheDocument();
  });

  it("opens that decision in the closed analysis and focuses it", async () => {
    const marker = await reviewedMarker(lossShard([0, 0, 75], [0, 40]));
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

  it("keeps the one announcer when a decision is opened before the news is written", async () => {
    const reviews: ((shard: PolicyShard) => void)[] = [];
    await playReviewedBy(
      () =>
        new Promise<PolicyShard>((resolve) => {
          reviews.push(resolve);
        }),
    );
    // Taken before the marks arrive, so that a remount would show.
    const announcer = document.querySelector('section > p[role="status"]');
    act(() => {
      reviews.forEach((resolve) => resolve(kingCostsMost));
    });

    fireEvent.click(await kingMarker());
    await settleStatus();

    expect(document.activeElement?.tagName).toBe("SUMMARY");
    expect(screen.getByText(/Hand complete\. Totals/u)).toBe(announcer);
  });

  it("opens each play from its own marker, down to a loss of 0.01", async () => {
    await playReviewedBy(() => lossShard([0, 0, 75], [0, 1]));
    fireEvent.click(await screen.findByRole("button", { name: CLUBS_LOST }));

    expect(
      [...document.querySelectorAll("details[data-play][open]")].map((row) =>
        row.getAttribute("data-play"),
      ),
    ).toStrictEqual(["KC"]);
  });

  it("lets go of a selected card's score", async () => {
    const marker = await reviewedMarker();
    const six = playedCard(/^6 of hearts: /u);
    fireEvent.click(six);

    expect(six).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(marker);

    expect(six).toHaveAttribute("aria-pressed", "false");
  });

  it("drops the markers when the next hand is dealt", async () => {
    await reviewedMarker();

    click("Deal");
    await screen.findByRole("group", { name: "Your deal" });
    cut();
    await screen.findByText(/Your play\. Count 10\./u);
    click("Play K of hearts");

    expect(history()).toHaveTextContent("You played K");
    expect(markers()).toStrictEqual([]);
  });
});
