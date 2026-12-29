/* jscpd:ignore-start */
import * as cribLoader from "../game/expectedCribPointsTableLoader";
import * as playLoader from "../game/expectedPlayPointsTableLoader";
import type { BotHandResult, BotShardLookup } from "../game/botHand";
import {
  FIRST_CHOICE,
  SECOND_CHOICE,
  botHandDeal,
  botShard,
  costedRow,
  costedShard,
  firstMenu,
  frequencyShard,
  leadingHand,
  policyRow,
  policyShardAt,
  reviewedHand,
  secondMenu,
} from "../game/botHand.test.common";
import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  click,
  cutAtQueen,
  finishDealerPegging,
  mountReportedHand,
  openDealerPegging,
  recordPlayEvents,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { StrictMode } from "react";
import { loadExpectedTables } from "./expectedTables";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { shippedTableIdentity } from "../game/tableIdentity";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");

const shard = costedShard([0, 3, 200, 797], [0, 0, 0, 0]);
const REVIEW = /^Analysis: /u;
const EXPLANATION = "How these figures are worked out";
const MIDDLE_BUTTON = 1;
const RIGHT_BUTTON = 2;
const TRAINER_LINK = "Compare every discard in the discard trainer";

// Jsdom sends a toggle event in a later task, as browsers do.
const toggle = async (text: RegExp | string) => {
  const summary = screen.getByText(text);
  const settled = new Promise((resolve) => {
    summary.closest("details")!.addEventListener("toggle", resolve, {
      once: true,
    });
  });
  fireEvent.click(summary);
  await settled;
};

const mountReview = (hand: BotHandResult) => {
  const reportEvent = recordPlayEvents();
  render(
    <HandReview
      hand={hand}
      lookup={() => shard}
      reportEvent={(...[name, parameters]) => {
        // Ratings report themselves, so they have their own tests below.
        if (!name.endsWith("_rated")) {
          reportEvent(name, parameters);
        }
      }}
      sortOrder={SortOrder.Descending}
      tryId="try"
    />,
  );
  return reportEvent;
};

const ratingsFrom = async (lookup: BotShardLookup) => {
  // The app has them loaded already, as the bot's discard needs both.
  await loadExpectedTables(cribLoader.loadTable, playLoader.loadTable);
  const reportEvent = recordPlayEvents();
  // Strict mode runs each effect twice, so a second report would show here.
  const { unmount } = render(
    <StrictMode>
      <HandReview
        hand={reviewedHand}
        lookup={lookup}
        reportEvent={(...[name, parameters]) => reportEvent(name, parameters)}
        sortOrder={SortOrder.Descending}
        tryId="try"
      />
    </StrictMode>,
  );
  // Leaving at once, as the next deal would, must not lose the pegging figure.
  unmount();
  await act(() => Promise.resolve());
  return reportEvent.mock.calls;
};

const hand = { schemaVersion: 1, seat: "dealer", tryId: "try" };
const { crib, play } = shippedTableIdentity;
const discardRating = [
  "play_discard_rated",
  {
    ...hand,
    // This throw trails the best one by 0.0001.
    expectedPointsLoss: expect.closeTo(0.0001, 4) as unknown as number,
    tableId: [crib, play]
      .map(({ means_sha256: digest }) => digest.slice(0, 12))
      .join("-"),
  },
];

describe("ratings reported from a finished hand", () => {
  it("sends each loss once, even after the review has closed", async () => {
    await expect(ratingsFrom(() => shard)).resolves.toStrictEqual([
      discardRating,
      [
        "play_pegging_rated",
        {
          ...hand,
          peggingPointsLoss: 0.18,
          policyId: policyFilesId.slice(0, 12),
        },
      ],
    ]);
  });

  it("sends no pegging loss when only some plays have a cost", async () => {
    const partlyCosted = policyShardAt([
      [FIRST_CHOICE, costedRow(firstMenu, [0, 3, 200, 797], [0, 0, 0, 0])],
      [SECOND_CHOICE, policyRow(secondMenu, [250, 750])],
    ]);

    await expect(ratingsFrom(() => partlyCosted)).resolves.toStrictEqual([
      discardRating,
    ]);
  });

  it("sends no pegging loss when the plays have no costs", async () => {
    await expect(ratingsFrom(() => frequencyShard)).resolves.toStrictEqual([
      discardRating,
    ]);
  });
});

describe("reports from the post-hand review", () => {
  it("counts each opening, but not a close or the explanation inside", async () => {
    const reportEvent = mountReview(reviewedHand);
    await screen.findByText(EXPLANATION);
    await toggle(REVIEW);
    await toggle(EXPLANATION);
    await toggle(REVIEW);
    await toggle(REVIEW);

    const opening = ["play_review_opened", { seat: "dealer", tryId: "try" }];

    expect(reportEvent.mock.calls).toStrictEqual([opening, opening]);
  });

  it("names the seat the player held as pone", async () => {
    const reportEvent = mountReview(leadingHand);
    await toggle(REVIEW);

    expect(reportEvent.mock.calls).toStrictEqual([
      ["play_review_opened", { seat: "pone", tryId: "try" }],
    ]);
  });

  it("counts a middle click on the trainer link, but not a right click", async () => {
    const reportEvent = mountReview(reviewedHand);
    const link = await screen.findByRole("link", { name: TRAINER_LINK });
    const auxClick = (button: number) =>
      fireEvent(link, new MouseEvent("auxclick", { bubbles: true, button }));
    auxClick(RIGHT_BUTTON);

    expect(reportEvent).not.toHaveBeenCalled();

    auxClick(MIDDLE_BUTTON);

    expect(reportEvent.mock.calls).toStrictEqual([
      ["play_trainer_opened", { seat: "dealer", tryId: "try" }],
    ]);
  });

  it("joins the review and its link to the hand that was dealt", async () => {
    using random = cutAtQueen();
    const reportEvent = mountReportedHand(() => botShard, botHandDeal);
    await openDealerPegging();
    click("Play K of hearts");
    await finishDealerPegging();
    await toggle(REVIEW);
    // Another tab leaves this page alone, and is still a use of the link.
    const link = screen.getByRole("link", { name: TRAINER_LINK });
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);
    fireEvent.click(link, { metaKey: true });
    const started = reportEvent.mock.calls.find(
      ([name]) => name === "play_hand_started",
    );
    const joined = { seat: "dealer", tryId: started?.[1].tryId };

    expect({
      drawCount: random.mock.calls.length,
      reports: reportEvent.mock.calls.slice(-3),
    }).toStrictEqual({
      drawCount: 1,
      reports: [
        ["play_review_opened", joined],
        ["play_trainer_opened", joined],
        ["play_trainer_opened", joined],
      ],
    });
  });
});
