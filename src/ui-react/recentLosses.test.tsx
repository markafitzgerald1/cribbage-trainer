/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import * as trainerClasses from "./Trainer.module.css";
import { type HandLosses, recentOf, recordDiscardLoss } from "../ui/playLosses";
import { describe, expect, it } from "@jest/globals";
import { render, renderHook, screen } from "@testing-library/react";
import {
  renderRecentLosses,
  renderRecentSummary,
  useRecentLosses,
} from "./recentLosses";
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

const renderSummaryAndSection = (hands: readonly HandLosses[]) => {
  const losses = recordedOf(hands);
  render(
    <>
      <p data-testid="summary">{renderRecentSummary(losses)}</p>
      {renderRecentLosses(losses)}
    </>,
  );
};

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

  it("shows only the last 20 figure when 20 hands are recorded", () => {
    renderSummaryAndSection(makeSequence([20, 0.5, 0.25]));

    expect(screen.getByTestId("summary")).toHaveTextContent(
      /^Per hand, last 20: discard 0\.500\.50 points, pegging 0\.250\.25 points$/u,
    );
    expect(
      screen.getByRole("region", { name: "Recent hands against the bot" }),
    ).not.toHaveTextContent(/still stored/iu);
  });

  it.each([
    {
      hands: makeSequence(
        [4, 0, 0.4],
        [1, 5, null],
        [16, 1, 0.9],
        [4, 6, null],
      ),
      name: "both spans differ and pegging counts only rated hands",
      section:
        /Over your last 20 hands, lost per hand: discard 2\.002\.00 points, pegging 0\.900\.90 points\. Pegging counts only hands with every play rated: 16\.Over all 25 hands still stored, lost per hand: discard 1\.801\.80 points, pegging 0\.800\.80 points\. Pegging counts only hands with every play rated: 20\./u,
      summary:
        /^Per hand, last 20: discard 2\.002\.00 points, pegging 0\.900\.90 points \(16 rated\) All 25 still stored: discard 1\.801\.80 points, pegging 0\.800\.80 points \(20 rated\)$/u,
    },
    {
      hands: makeSequence([1, 0.06, 0.5], [24, 0, null]),
      name: "the stored discard average falls below 0.01 and recent pegging is unrated",
      section:
        /Over your last 20 hands, lost per hand: discard 0\.000\.00 points, pegging not rated\.Over all 25 hands still stored, lost per hand: discard < 0\.01less than 0\.01 points, pegging 0\.500\.50 points\. Pegging counts only hands with every play rated: 1\./u,
      summary:
        /^Per hand, last 20: discard 0\.000\.00 points, pegging not rated All 25 still stored: discard < 0\.01less than 0\.01 points, pegging 0\.500\.50 points \(1 rated\)$/u,
    },
    {
      hands: makeSequence([980, 0, 0], [20, 1, 0.5]),
      name: "the stored cap of 1,000 hands is reached",
      section:
        /Over your last 20 hands, lost per hand: discard 1\.001\.00 points, pegging 0\.500\.50 points\.Over all 1,000 hands still stored, lost per hand: discard 0\.020\.02 points, pegging 0\.010\.01 points\./u,
      summary:
        /^Per hand, last 20: discard 1\.001\.00 points, pegging 0\.500\.50 points All 1,000 still stored: discard 0\.020\.02 points, pegging 0\.010\.01 points$/u,
    },
  ])(
    "shows last 20 beside all stored when $name",
    ({ hands, section, summary }) => {
      renderSummaryAndSection(hands);

      expect(screen.getByTestId("summary")).toHaveTextContent(summary);
      expect(
        screen.getByRole("region", { name: "Recent hands against the bot" }),
      ).toHaveTextContent(section);
    },
  );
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

      expect(result.current.recent).toHaveLength(20);
      expect(result.current.recent.map((hand) => hand.id)).toContain(id);
      expect(result.current.all).toHaveLength(allLength);
      expect(result.current.all.map((hand) => hand.id)).toContain(id);
    },
  );
});
