import { describe, expect, it, jest } from "@jest/globals";
/* jscpd:ignore-start */
import {
  findCaption,
  renderHand,
  renderScoredPossibleKeepDiscards,
  reportedWith,
  waitForAnalysis,
} from "./ScoredPossibleKeepDiscards.test.common";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { CARDS_PER_DISCARD } from "../game/facts";
import { Combination } from "js-combinatorics";
import { CribRole } from "../game/expectedCribPoints";
import { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import type { ScoredPossibleKeepDiscardsProps } from "./ScoredPossibleKeepDiscards";
import { dealHand } from "../game/dealHand";
import { expectedCribPointsTable } from "../analysis/analysis.test.common";
import { parseHand } from "../game/Card";
import { setTableSync as setPlayTableSync } from "../game/expectedPlayPointsTableLoader";
import { setTableSync } from "../game/expectedCribPointsTableLoader";
import { shippedTableIdentity } from "../game/tableIdentity";
import { toDealtCards } from "../game/toDealtCards";
/* jscpd:ignore-end */

const mockLoadCribTable = jest.fn(() => {
  const actualLoader = jest.requireActual<
    typeof import("../game/expectedCribPointsTableLoader")
  >("../game/expectedCribPointsTableLoader");
  return actualLoader.loadTable();
});

jest.mock<typeof import("../game/expectedCribPointsTableLoader")>(
  "../game/expectedCribPointsTableLoader",
  () => ({
    ...jest.requireActual<
      typeof import("../game/expectedCribPointsTableLoader")
    >("../game/expectedCribPointsTableLoader"),
    loadTable: () => mockLoadCribTable(),
  }),
);

const REPORTED_HAND = "AH,2H,3H,4H,5H,6H";

const REPORTED_ANALYSIS_CASES = [
  {
    admission: expect.any(Object),
    cribRole: CribRole.Pone,
    discards: parseHand("AH,2H"),
    expected: {
      cribRole: CribRole.Pone,
      oppositeRoleExpectedPointsLoss: expect.any(Number),
      quality: {
        expectedPointsLoss: expect.any(Number),
        isOptimal: expect.any(Boolean),
      },
    },
    name: "the role and what the chosen discard gave up",
  },
  {
    admission: null,
    cribRole: CribRole.Dealer,
    discards: null,
    expected: {
      cribRole: CribRole.Dealer,
      oppositeRoleExpectedPointsLoss: null,
      quality: null,
    },
    name: "no decision quality until two cards are discarded",
  },
];

const mathRandom = Math.random;

const dealAndRender = () => {
  const dealtHand = dealHand(mathRandom);
  const { container } = renderScoredPossibleKeepDiscards(dealtHand);

  return { container, dealtHand };
};

const getColumnValues = (container: HTMLElement, cellIndex: number) =>
  Array.from(container.querySelectorAll<HTMLTableRowElement>("tbody tr")).map(
    (row) => {
      const cellText = row.cells.item(cellIndex)?.textContent?.replace("▸", "");

      return Number(cellText);
    },
  );

const renderPoneAnalysis = (cards: string, discards: string) =>
  renderHand(cards, discards, { cribRole: CribRole.Pone });

describe("scored possible keep discards component", () => {
  it("should render each possible keep and discard pair exactly once", () => {
    const { container } = dealAndRender();

    const nCombs = Number(
      new Combination(dealHand(mathRandom), CARDS_PER_DISCARD).length,
    );

    expect(container.querySelectorAll("tbody tr")).toHaveLength(nCombs);
  });

  it("should highlight exactly one row when hand contains duplicate ranks", async () => {
    const handWithDuplicateFives = toDealtCards(
      parseHand("5S,5H,6S,7S,8S,9S"),
      parseHand("5H,9S"),
    );

    const { container } = renderScoredPossibleKeepDiscards(
      handWithDuplicateFives,
    );
    await findCaption(container);

    // Use mock-highlighted because CSS modules are mocked
    const highlightedRows = container.querySelectorAll(".mock-highlighted");

    expect(highlightedRows).toHaveLength(1);
  });

  it("names a discarded pair with its spade first", () => {
    renderHand("5H,5S,6S,7S,8S,9S", "5H,5S");

    expect(
      screen
        .getByRole("button", { name: /discard 5♠ 5♥$/u })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });

  it("labels the net column with the net expected points sort", () => {
    renderScoredPossibleKeepDiscards(dealHand(mathRandom), {
      cribRole: CribRole.Pone,
    });

    expect(
      screen.getByRole("button", { name: "Net: Sort by net expected points" }),
    ).toBeTruthy();
  });

  it.each([
    { cellIndex: 1, scoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandPoints },
    { cellIndex: 2, scoreSortKey: ScoredKeepDiscardSortKey.ExpectedCribPoints },
    {
      cellIndex: 3,
      scoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandAndCribPoints,
    },
    { cellIndex: 4, scoreSortKey: ScoredKeepDiscardSortKey.ExpectedPlayPoints },
    { cellIndex: 5, scoreSortKey: ScoredKeepDiscardSortKey.ExpectedNetPoints },
  ])(
    "sorts rows by the $scoreSortKey score sort key prop",
    ({ cellIndex, scoreSortKey }) => {
      expect.hasAssertions();

      const { container } = renderScoredPossibleKeepDiscards(
        dealHand(mathRandom),
        { scoreSortKey },
      );

      const values = getColumnValues(container, cellIndex);

      expect(values).toStrictEqual(
        [...values].sort((left, right) => right - left),
      );
    },
  );

  it.each([
    {
      headerName: /^Hand:/u,
      scoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandPoints,
    },
    {
      headerName: /^Crib:/u,
      scoreSortKey: ScoredKeepDiscardSortKey.ExpectedCribPoints,
    },
    {
      headerName: /^H\+C:/u,
      scoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandAndCribPoints,
    },
    {
      headerName: /^Play:/u,
      scoreSortKey: ScoredKeepDiscardSortKey.ExpectedPlayPoints,
    },
    {
      headerName: /^Net:/u,
      scoreSortKey: ScoredKeepDiscardSortKey.ExpectedNetPoints,
    },
  ])(
    "notifies the change handler with $scoreSortKey when the $headerName header is clicked",
    ({ headerName, scoreSortKey }) => {
      expect.hasAssertions();

      const onScoreSortKeyChange = jest.fn();
      renderScoredPossibleKeepDiscards(dealHand(mathRandom), {
        onScoreSortKeyChange,
      });

      fireEvent.click(screen.getByRole("button", { name: headerName }));

      expect(onScoreSortKeyChange).toHaveBeenCalledWith(scoreSortKey);
    },
  );

  const renderAndExpectLoading = (onAnalysisRendered = jest.fn()) => {
    setTableSync(null);
    setPlayTableSync(null);

    renderScoredPossibleKeepDiscards(dealHand(mathRandom), {
      onAnalysisRendered,
      preload: false,
    });

    expect(screen.getByText("Loading analysis...")).toBeTruthy();
  };

  const renderFailedLoad = async (onAnalysisRendered = jest.fn()) => {
    mockLoadCribTable.mockRejectedValueOnce(new Error("Fake load error"));

    renderAndExpectLoading(onAnalysisRendered);

    await waitFor(() => {
      expect(screen.getByText("Failed to load analysis.")).toBeTruthy();
    }, waitForAnalysis);
  };

  const expectLoaded = async () => {
    await waitFor(() => {
      expect(screen.queryByText("Loading analysis...")).toBeNull();
    }, waitForAnalysis);
    return screen.getByRole("table");
  };

  it("reports a rendered analysis and notifies status once results are on screen", async () => {
    const onAnalysisRendered = jest.fn();
    const onStatusChange = jest.fn();
    const dealtCards = toDealtCards(
      parseHand("AH,2H,3H,4H,5H,6H"),
      parseHand("AH,2H"),
    );
    const { unmount } = renderScoredPossibleKeepDiscards(dealtCards, {
      onAnalysisRendered,
      onStatusChange,
    });

    await waitFor(() => {
      expect(onStatusChange).toHaveBeenCalledWith(
        expect.stringMatching(/Optimal discard|Sub-optimal/u),
      );
    }, waitForAnalysis);

    expect(onAnalysisRendered).toHaveBeenCalledWith(
      expect.any(Object),
      shippedTableIdentity,
      expect.any(Object),
      expect.any(Function),
    );

    unmount();

    expect(onStatusChange).toHaveBeenLastCalledWith("");
  });

  it.each(REPORTED_ANALYSIS_CASES)(
    "reports $name",
    async ({ admission, cribRole, discards, expected }) => {
      const onAnalysisRendered =
        jest.fn<ScoredPossibleKeepDiscardsProps["onAnalysisRendered"]>();
      renderScoredPossibleKeepDiscards(
        toDealtCards(parseHand(REPORTED_HAND), discards),
        { cribRole, onAnalysisRendered },
      );

      // Awaited so a sub-optimal verdict's deferred settle lands inside act rather than after the test.
      await waitFor(() => {
        expect(onAnalysisRendered).toHaveBeenCalledWith(
          ...reportedWith(admission),
        );
      }, waitForAnalysis);

      expect(onAnalysisRendered).toHaveBeenCalledWith(
        expected,
        shippedTableIdentity,
        admission,
        expect.any(Function),
      );
    },
  );

  it("reports no rendered analysis while the tables are still loading", async () => {
    const onAnalysisRendered = jest.fn();
    renderAndExpectLoading(onAnalysisRendered);

    expect(onAnalysisRendered).not.toHaveBeenCalled();

    await expectLoaded();

    expect(onAnalysisRendered).toHaveBeenCalledWith(
      expect.any(Object),
      shippedTableIdentity,
      null,
      expect.any(Function),
    );
  });

  it("reports no rendered analysis when the load fails", async () => {
    const onAnalysisRendered = jest.fn();
    await renderFailedLoad(onAnalysisRendered);

    expect(onAnalysisRendered).not.toHaveBeenCalled();
  });

  it("renders loading state when table is not loaded, then renders content once loaded", async () => {
    renderAndExpectLoading();

    await expect(expectLoaded()).resolves.toBeTruthy();
  });

  it("handles loading error gracefully and allows retry", async () => {
    await renderFailedLoad();
    mockLoadCribTable.mockResolvedValueOnce(expectedCribPointsTable);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await expect(expectLoaded()).resolves.toBeTruthy();
  });

  describe("highlight tiers", () => {
    it("marks all three tied discards when three discards tie for best, with chosen row highlighted and accessible descriptions outside cells", () => {
      const { container } = renderPoneAnalysis("9D,9C,9H,4C,4H,3S", "3S,9C");
      const rows = Array.from(
        container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
      );
      const rowSummaries = rows.slice(0, 4).map((row) => ({
        describedBy: row.getAttribute("aria-describedby"),
        hasHighlightedClass: row.className.includes("highlighted"),
        tier: row.getAttribute("data-highlight-tier"),
      }));

      expect(rowSummaries).toStrictEqual([
        {
          describedBy: "scored-discard-0-description",
          hasHighlightedClass: true,
          tier: "chosen",
        },
        {
          describedBy: "scored-discard-1-description",
          hasHighlightedClass: false,
          tier: "equal-best",
        },
        {
          describedBy: "scored-discard-2-description",
          hasHighlightedClass: false,
          tier: "equal-best",
        },
        {
          describedBy: null,
          hasHighlightedClass: false,
          tier: "none",
        },
      ]);

      // Ensure no description spans exist inside table cells (preventing double announcement)
      const cellIds = screen
        .getAllByRole("cell")
        .flatMap((cell) =>
          Array.from(cell.querySelectorAll("[id$=-description]")),
        );

      expect(cellIds).toHaveLength(0);

      // Verify description elements outside table
      const descriptions = [0, 1, 2].map(
        (index) =>
          container.querySelector(`#scored-discard-${index}-description`)
            ?.textContent,
      );

      expect(descriptions).toStrictEqual([
        "Optimal discard",
        "Equal-best discard",
        "Equal-best discard",
      ]);
    });

    it("marks chosen sub-optimal row as chosen and all tied top rows as equal-best", async () => {
      const { container } = renderPoneAnalysis("9D,9C,9H,4C,4H,3S", "9D,9C");
      await findCaption(container);
      const rows = screen.getAllByRole("row").slice(1);
      const chosenRow = rows.find(
        (row) => row.getAttribute("data-highlight-tier") === "chosen",
      );
      const equalBestRows = rows.filter(
        (row) => row.getAttribute("data-highlight-tier") === "equal-best",
      );
      const equalBestTiersAndTitles = equalBestRows.map((row) => ({
        hasEqualBestClass: row.className.includes("equalBest"),
        title: row.getAttribute("title"),
      }));

      expect(chosenRow?.className).toContain("highlighted");
      expect(equalBestRows).toHaveLength(3);
      expect(equalBestTiersAndTitles).toStrictEqual([
        { hasEqualBestClass: true, title: "Equal-best discard" },
        { hasEqualBestClass: true, title: "Equal-best discard" },
        { hasEqualBestClass: true, title: "Equal-best discard" },
      ]);
    });

    const renderDrillAndFindEarlierChoiceRow = async (
      drillPreviousDiscard: string,
    ) => {
      const { container } = renderHand("AH,2H,3H,4H,5H,6H", "AH,2H", {
        drillPreviousDiscard,
        isPracticeDrill: true,
      });
      await findCaption(container);

      return container.querySelector<HTMLTableRowElement>(
        'tr[data-is-earlier-choice="true"]',
      );
    };

    it.each([
      {
        drillPreviousDiscard: "5H,6H",
        expectedAriaLabel: "Earlier drill discard",
        expectedClassName: "earlierChoice",
        name: "marks earlier choice row when drillPreviousDiscard is provided",
      },
      {
        drillPreviousDiscard: "AH,2H",
        expectedAriaLabel: "Chosen discard matching earlier drill mistake",
        expectedClassName: "earlierAndChosen",
        name: "marks row as both chosen and earlier choice when matching chosen discard",
      },
    ])(
      "$name",
      async ({
        drillPreviousDiscard,
        expectedAriaLabel,
        expectedClassName,
      }) => {
        const match =
          await renderDrillAndFindEarlierChoiceRow(drillPreviousDiscard);

        expect(match).not.toBeNull();
        expect(match?.firstElementChild?.textContent).toContain(
          `${expectedAriaLabel}. Keep `,
        );
        expect(match?.className).toContain(expectedClassName);
      },
    );

    it("handles invalid drillPreviousDiscard gracefully without marking any row", async () => {
      const match = await renderDrillAndFindEarlierChoiceRow("invalid");

      expect(match).toBeNull();
    });
  });

  it("renders empty table body when no candidates exist", () => {
    const { container } = renderScoredPossibleKeepDiscards([]);

    expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
  });
});
