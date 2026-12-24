/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import * as trainerClasses from "./Trainer.module.css";
import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { renderRecentLosses } from "./recentLosses";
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
