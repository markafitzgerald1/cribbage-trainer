/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import * as trainerClasses from "./Trainer.module.css";
import { describe, expect, it } from "@jest/globals";
import { render, renderHook, screen } from "@testing-library/react";
import { renderRecentLosses, useRecentLosses } from "./recentLosses";
import { recordDiscardLoss } from "../ui/playLosses";
/* jscpd:ignore-end */

const renderPegging = (pegging: readonly number[]) =>
  render(
    renderRecentLosses(
      pegging.map((loss, index) => ({
        discard: 1,
        id: `${index}`,
        pegging: loss,
      })),
    ),
  );

describe("average loss wording", () => {
  it("does not call an average of exactly 0.01 smaller than that", () => {
    renderPegging([0.06, 0, 0, 0, 0, 0, 0.01]);

    expect(screen.getByText("0.01")).toBeInTheDocument();
    expect(screen.queryByText("< 0.01")).not.toBeInTheDocument();
  });

  it("shows each figure once and speaks it once", () => {
    renderPegging([0.5, 0.5]);

    expect(screen.getByText("0.50")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("0.50 points")).toHaveClass(
      trainerClasses.visuallyHidden,
    );
  });
});

const storeHands = (count: number) => {
  localStorage.clear();
  Array.from({ length: count }, (_, index) => recordDiscardLoss(`${index}`, 0));
};

describe("the hands a review averages", () => {
  it.each([
    { id: "0", name: "one that 20 newer hands have displaced" },
    { id: "unsaved", name: "one that never reached storage" },
  ])("is the newest 20, including $name", ({ id }) => {
    storeHands(25);
    const latest = { discard: 1, id, pegging: null };
    const { result } = renderHook(() => useRecentLosses(latest));

    expect(result.current).toHaveLength(20);
    expect(result.current.map((hand) => hand.id)).toContain(id);
  });
});
