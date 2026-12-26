/* jscpd:ignore-start */
import { costedNeverShard, reviewedHand } from "../game/botHand.test.common";
import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { readHandLosses } from "../ui/playLosses";
/* jscpd:ignore-end */

// Nothing here loads the discard tables, so the discard has no loss to give.
describe("review without the discard tables", () => {
  it("stores no loss rather than a discard that cost nothing", async () => {
    localStorage.clear();
    render(
      <HandReview
        hand={reviewedHand}
        lookup={() => costedNeverShard}
        sortOrder={SortOrder.Descending}
        tryId="latest"
      />,
    );
    await screen.findByText("The bot never makes this play.");

    expect(readHandLosses()).toStrictEqual([]);
  });
});
