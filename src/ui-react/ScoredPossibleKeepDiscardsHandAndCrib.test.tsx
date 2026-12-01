import "@testing-library/jest-dom/jest-globals";
import {
  deferredUncertainty,
  uniformUncertainty,
} from "../game/uncertaintySidecar.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import {
  findCaption,
  noUncertainty,
  renderHand,
  scoredElement,
} from "./ScoredPossibleKeepDiscards.test.common";
import {
  fireEvent,
  isInaccessible,
  screen,
  within,
} from "@testing-library/react";
import type { AnalysisRenderedHandler } from "./ScoredPossibleKeepDiscards";
import { CribRole } from "../game/expectedCribPoints";
import { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import type { UncertaintySource } from "../game/uncertaintyLoader";
import { parseHand } from "../game/Card";
import { shippedTableIdentity } from "../game/tableIdentity";
import { toDealtCards } from "../game/toDealtCards";

/*
 * As dealer, discarding A A ranks first by hand plus crib but not by net, so
 * a verdict read from the displayed order would call it optimal.
 */
const HAND = "AD,10C,5D,9H,KC,AS";
const HAND_AND_CRIB_BEST_DISCARD = "AD,AS";
const HAND_AND_CRIB_BEST_LABEL = "A♦ A♠";
const NET_BEST_LABEL = "K♣ 10♣";
const EXPAND_PREFIX = "Expand analysis for discard ";
// The arrow's name starts with the whole option, so match its ending.
const EXPAND_BEST = new RegExp(
  `${EXPAND_PREFIX}${HAND_AND_CRIB_BEST_LABEL}$`,
  "u",
);

const rowDiscardLabels = (container: HTMLElement): string[] =>
  Array.from(
    container.querySelectorAll<HTMLButtonElement>("tbody tr button"),
  ).map((button) =>
    String(button.getAttribute("aria-label")).replace(EXPAND_PREFIX, ""),
  );

const rowValueByDiscard = (
  container: HTMLElement,
  readRow: (row: HTMLTableRowElement) => string | null,
): Record<string, string | null> =>
  Object.fromEntries(
    Array.from(container.querySelectorAll<HTMLTableRowElement>("tbody tr")).map(
      (row, index): [string, string | null] => [
        String(rowDiscardLabels(container)[index]),
        readRow(row),
      ],
    ),
  );

const rowDescription = (row: HTMLTableRowElement): string | null => {
  const descriptionId = row.getAttribute("aria-describedby");
  return descriptionId === null
    ? null
    : (document.getElementById(descriptionId)?.textContent ?? null);
};

// Everything a row says about the verdict, leaving out only its stripe, which follows its displayed position.
const rowVerdict = (row: HTMLTableRowElement): string =>
  JSON.stringify([
    row.cells[0]
      ?.querySelector("[id]")
      ?.textContent?.replace(/^Option \d+ of \d+\. /u, ""),
    row.getAttribute("data-highlight-tier"),
    row.getAttribute("data-is-earlier-choice"),
    row.getAttribute("title"),
    rowDescription(row),
  ]);

interface VerdictCase {
  readonly drillPreviousDiscard: string | null;
  readonly uncertainty: UncertaintySource;
}

const renderVerdict = async (
  scoreSortKey: ScoredKeepDiscardSortKey,
  { drillPreviousDiscard, uncertainty }: VerdictCase,
) => {
  const onAnalysisRendered = jest.fn<AnalysisRenderedHandler>();
  const onStatusChange = jest.fn<(statusText: string) => void>();
  const { container, unmount } = renderHand(HAND, HAND_AND_CRIB_BEST_DISCARD, {
    cribUncertaintySource: uncertainty,
    drillPreviousDiscard,
    onAnalysisRendered,
    onStatusChange,
    playUncertaintySource: uncertainty,
    scoreSortKey,
  });
  const caption = await findCaption(container);
  const [analysis, tableIdentity, admission, judgeAtDeadline] =
    onAnalysisRendered.mock.lastCall ?? [];
  const verdict = {
    // React's generated ids differ per mount and say nothing about the verdict.
    caption: caption.outerHTML.replace(/_r_\w+_/gu, "_id_"),
    reported: [analysis, tableIdentity, admission, judgeAtDeadline?.()],
    rows: rowValueByDiscard(container, rowVerdict),
    spokenVerdict: onStatusChange.mock.calls
      .map(([statusText]) => statusText)
      .filter(Boolean)
      .at(-1),
    tiers: rowValueByDiscard(container, (row) =>
      row.getAttribute("data-highlight-tier"),
    ),
  };
  const chosenExpandButton = screen.getByRole("button", {
    name: EXPAND_BEST,
  });
  fireEvent.click(chosenExpandButton);
  const expandedChosenRow =
    chosenExpandButton.closest("tr")?.nextElementSibling?.textContent;
  unmount();
  return {
    ...verdict,
    captionLabel: caption.getAttribute("aria-label"),
    expandedChosenRow,
  };
};

const NO_DRILL_NO_SIDECARS: VerdictCase = {
  drillPreviousDiscard: null,
  uncertainty: noUncertainty,
};

const renderBothSorts = async (verdictCase = NO_DRILL_NO_SIDECARS) => ({
  byHandAndCrib: await renderVerdict(
    ScoredKeepDiscardSortKey.ExpectedHandAndCribPoints,
    verdictCase,
  ),
  byNet: await renderVerdict(
    ScoredKeepDiscardSortKey.ExpectedNetPoints,
    verdictCase,
  ),
});

const renderSelectedAnalysis = async () => {
  const { container } = renderHand(HAND, HAND_AND_CRIB_BEST_DISCARD);
  await findCaption(container);
};

const openAnalysisBreakdown = async () => {
  await renderSelectedAnalysis();
  fireEvent.click(
    screen.getByRole("button", {
      name: EXPAND_BEST,
    }),
  );
};

describe("expanded analysis announcements", () => {
  it("exposes hand values, zero, and the inapplicable nobs entry", async () => {
    await openAnalysisBreakdown();

    const runs = screen.getByText("Hand, runs zero.");
    const nobs = screen.getByText("Hand, nobs not applicable before starter.");

    expect(isInaccessible(runs)).toBe(false);
    expect(isInaccessible(nobs)).toBe(false);
    expect(runs.closest('[role="group"]')).toBeNull();
  });

  it("names categories in the cut and crib toggles and their revealed rows", async () => {
    await openAnalysisBreakdown();
    const cut = screen.getByRole("button", { name: /^\+Cut avg/u });
    const crib = screen.getByRole("button", { name: /^Crib avg/u });

    expect(cut).toHaveAccessibleName(
      /^\+Cut avg, fifteens .*\+Cut avg, total 2\.17\.$/u,
    );
    expect(crib).toHaveAccessibleName(
      /^Crib avg, fifteens .*Crib avg, total 5\.24\.$/u,
    );

    fireEvent.click(cut);
    fireEvent.click(crib);

    expect(
      screen.getAllByText(/^Cut .*?, runs (?:zero|\d+)\.$/u).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/^Crib starter .*?, pairs (?:zero|\d+\.\d{2})\.$/u)
        .length,
    ).toBeGreaterThan(0);
  });

  it("names each pegging seat and category in the toggle and its revealed rows", async () => {
    await openAnalysisBreakdown();
    const peg = screen.getByRole("button", { name: /^Peg avg, You - Opp/u });

    expect(peg).toHaveAccessibleName(
      /^Peg avg, You - Opp, fifteens .*Peg avg, You - Opp, total 0\.74\.$/u,
    );

    fireEvent.click(peg);

    expect(
      isInaccessible(
        screen.getByText(/^Peg avg, Pone, last card \d+\.\d{2}\.$/u),
      ),
    ).toBe(false);
    expect(
      isInaccessible(
        screen.getByText(/^Peg avg, Dealer, last card \d+\.\d{2}\.$/u),
      ),
    ).toBe(false);
  });
});

describe("analysis row announcements", () => {
  it("exposes a column name, a sort action, and the score's own context", async () => {
    await renderSelectedAnalysis();
    const header = screen.getByRole("columnheader", {
      name: "Expected hand points",
    });

    expect(header).toHaveAccessibleDescription("");
    expect(
      within(header).getByRole("button", {
        name: "Hand: Sort by expected hand points",
      }),
    ).toBeVisible();
    expect(
      screen.getAllByRole("cell", { name: "Expected hand points 6.17" })[0],
    ).toBeVisible();
  });

  it.each([
    {
      cribRole: CribRole.Dealer,
      scores:
        "Hand 6.17, crib plus 5.24, hand plus crib 11.41, pegging plus 0.74, net 12.16 points.",
    },
    {
      cribRole: CribRole.Pone,
      scores:
        "Hand 6.17, crib minus 6.08, hand plus crib 0.09, pegging minus 1.81, net minus 1.72 points.",
    },
  ])(
    "names the kept cards and the five figures on an analysis row as $cribRole",
    async ({ cribRole, scores }) => {
      const { container } = renderHand(HAND, HAND_AND_CRIB_BEST_DISCARD, {
        cribRole,
      });
      await findCaption(container);
      const expandButton = screen.getByRole("button", {
        name: EXPAND_BEST,
      });
      const name =
        "Keep Five of diamonds, Nine of hearts, Ten of clubs, King of clubs. " +
        `Discard Ace of diamonds, Ace of spades. ${scores}`;

      const row = expandButton.closest("tr")!;
      const [cards] = within(row).getAllByRole("cell");
      const description = String(rowDescription(row));

      expect(cards).toHaveAccessibleName(
        `Option ${row.sectionRowIndex + 1} of 15. ${name}`,
      );
      expect(cards).toHaveAccessibleDescription(description);
      expect(row).toHaveAccessibleName("Discard option");
    },
  );
});

describe("ranking by hand plus crib", () => {
  it.each([
    {
      ...NO_DRILL_NO_SIDECARS,
      name: "without uncertainty sidecars",
      verdict: /^Sub-optimal/u,
    },
    {
      drillPreviousDiscard: null,
      name: "with both sidecars loaded",
      uncertainty: deferredUncertainty(uniformUncertainty(1)),
      verdict: /simulation noise/iu,
    },
    {
      drillPreviousDiscard: "KC,10C",
      name: "in a drill whose earlier discard was the net best",
      uncertainty: noUncertainty,
      verdict: /^Sub-optimal/u,
    },
  ])(
    "leaves everything the table says about the verdict on net $name",
    async ({ drillPreviousDiscard, uncertainty, verdict }) => {
      const { byHandAndCrib, byNet } = await renderBothSorts({
        drillPreviousDiscard,
        uncertainty,
      });

      expect(byHandAndCrib.captionLabel).toMatch(verdict);
      expect(byHandAndCrib.spokenVerdict).toBe(byHandAndCrib.captionLabel);
      expect(byHandAndCrib.tiers[HAND_AND_CRIB_BEST_LABEL]).toBe("chosen");
      expect(byHandAndCrib.reported[1]).toBe(shippedTableIdentity);
      expect(byHandAndCrib).toStrictEqual(byNet);
    },
  );

  it("re-ranks the same hand when the sort changes after mount", async () => {
    const dealtCards = toDealtCards(
      parseHand(HAND),
      parseHand(HAND_AND_CRIB_BEST_DISCARD),
    );
    const { container, rerender } = renderHand(
      HAND,
      HAND_AND_CRIB_BEST_DISCARD,
    );
    await findCaption(container);
    const firstRowAfterSortingBy = (scoreSortKey: ScoredKeepDiscardSortKey) => {
      rerender(scoredElement(dealtCards, { scoreSortKey }));
      return rowDiscardLabels(container)[0];
    };

    expect([
      firstRowAfterSortingBy(
        ScoredKeepDiscardSortKey.ExpectedHandAndCribPoints,
      ),
      firstRowAfterSortingBy(ScoredKeepDiscardSortKey.ExpectedNetPoints),
    ]).toStrictEqual([HAND_AND_CRIB_BEST_LABEL, NET_BEST_LABEL]);
  });
});
