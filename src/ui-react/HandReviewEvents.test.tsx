/* jscpd:ignore-start */
import {
  botHandDeal,
  botShard,
  costedShard,
  leadingHand,
  reviewedHand,
} from "../game/botHand.test.common";
import {
  click,
  cutAtQueen,
  finishDealerPegging,
  mountReportedHand,
  openDealerPegging,
  recordPlayEvents,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import type { BotHandResult } from "../game/botHand";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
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
      reportEvent={(...[name, parameters]) => reportEvent(name, parameters)}
      sortOrder={SortOrder.Descending}
      tryId="try"
    />,
  );
  return reportEvent;
};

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
