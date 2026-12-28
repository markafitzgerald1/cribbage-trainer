/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import * as trainerClasses from "./Trainer.module.css";
import { type HandLosses, recentOf, recordDiscardLoss } from "../ui/playLosses";
import { describe, expect, it } from "@jest/globals";
import { render, renderHook, screen, within } from "@testing-library/react";
import { renderRecentLosses, useRecentLosses } from "./recentLosses";
/* jscpd:ignore-end */

const recordedOf = (hands: readonly HandLosses[]) => ({
  all: hands,
  recent: recentOf(hands),
});

const renderPegging = (pegging: readonly number[]) =>
  render(
    renderRecentLosses(
      recordedOf(
        pegging.map((loss, index) => ({
          discard: 1,
          id: `${index}`,
          pegging: loss,
        })),
      ),
    ),
  );

const makeSequence = (
  ...groups: readonly (readonly [
    count: number,
    discard: number,
    pegging: number | null,
  ])[]
): HandLosses[] =>
  groups
    .flatMap(([count, discard, pegging]) =>
      Array.from({ length: count }, () => ({ discard, pegging })),
    )
    .map((entry, index) => ({ ...entry, id: `hand-${index}` }));

describe("average loss wording", () => {
  it("does not call an average of exactly 0.01 smaller than that", () => {
    renderPegging([0.06, 0, 0, 0, 0, 0, 0.01]);

    expect(screen.getByText("0.01")).toBeInTheDocument();
    expect(screen.queryByText("< 0.01")).not.toBeInTheDocument();
  });

  it("shows each figure once and speaks it once", () => {
    renderPegging([0.008, 0]);

    expect(screen.getByText("< 0.01")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("less than 0.01 points")).toHaveClass(
      trainerClasses.visuallyHidden,
    );
  });

  it("names both axes and gives each span its own rated denominator", () => {
    render(
      renderRecentLosses(
        recordedOf(
          makeSequence([4, 0, 0.4], [1, 5, null], [16, 1, 0.9], [4, 6, null]),
        ),
      ),
    );

    expect(
      screen.getByRole("table", { name: "Points lost per hand (a guide)" }),
    ).toBeVisible();
    expect(
      screen.getAllByRole("columnheader").map((cell) => cell.textContent),
    ).toStrictEqual(["Lost per hand", "Discard", "Pegging"]);
    expect(
      screen
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.querySelector('[scope="row"]')?.textContent),
    ).toStrictEqual(["Last 20", "All 25"]);
    expect(
      screen.getAllByRole("cell").map((cell) => cell.textContent),
    ).toStrictEqual([
      "2.002.00 points",
      "0.900.90 points (16\u00a0rated)",
      "1.801.80 points",
      "0.800.80 points (20\u00a0rated)",
    ]);
  });

  it("distinguishes unrated pegging from zero and speaks a tiny discard average", () => {
    render(
      renderRecentLosses(
        recordedOf(makeSequence([1, 0.06, 0.5], [24, 0, null])),
      ),
    );

    const recent = within(screen.getByRole("row", { name: /Last 20/u }));
    const all = within(screen.getByRole("row", { name: /All 25/u }));

    expect(recent.getByRole("cell", { name: "0.00 points" })).toBeVisible();
    expect(recent.getByRole("cell", { name: "not rated" })).toBeVisible();
    expect(
      all.getByRole("cell", { name: "less than 0.01 points" }),
    ).toHaveTextContent("< 0.01");
    expect(
      all.getByRole("cell", { name: "0.50 points (1\u00a0rated)" }),
    ).toBeVisible();
  });
});

const storeHands = (count: number) => {
  localStorage.clear();
  Array.from({ length: count }, (_, index) => recordDiscardLoss(`${index}`, 0));
};

describe("the hands a review averages", () => {
  it.each([
    { allLength: 25, id: "0", name: "one that 20 newer hands have displaced" },
    { allLength: 26, id: "unsaved", name: "one that never reached storage" },
  ])(
    "keeps the newest 20 and all stored, including $name",
    ({ allLength, id }) => {
      storeHands(25);
      const latest = { discard: 1, id, pegging: null };
      const { result } = renderHook(() => useRecentLosses(latest));

      expect(result.current.recent.map((hand) => hand.id)).toStrictEqual([
        ...Array.from({ length: 19 }, (_, index) => `${index + 6}`),
        id,
      ]);
      expect(result.current.all).toHaveLength(allLength);
      expect(result.current.all.map((hand) => hand.id)).toContain(id);
    },
  );
});

describe("the longest span a review names", () => {
  it.each([
    { count: 999, name: "All 999" },
    { count: 1000, name: "Last 1,000" },
  ])("calls $count stored hands $name", ({ count, name }) => {
    render(
      renderRecentLosses(
        recordedOf(
          Array.from({ length: count }, (_, index) => ({
            discard: 0,
            id: `${index}`,
            pegging: null,
          })),
        ),
      ),
    );

    expect(screen.getByText(name)).toBeVisible();
  });
});
