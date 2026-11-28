/* jscpd:ignore-start */
import {
  CribRole,
  type ExpectedCribPointsTable,
} from "../game/expectedCribPoints";
import {
  type DiscardHighlightTier,
  ScoredPossibleKeepDiscard,
} from "./ScoredPossibleKeepDiscard";
import {
  EXPECTED_POINTS_FRACTION_DIGITS,
  type MistakeClassification,
} from "../analysis/classifyMistake";
import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import { CARDS_PER_KEPT_HAND } from "../game/facts";
import { SORT_ORDER_NAMES } from "../ui/SortOrderName";
import { SortOrder } from "../ui/SortOrder";
import { createElement } from "react";
import { dealHand } from "../game/dealHand";
import expectedCribPointsTableData from "../game/expectedCribPointsTable.json";
import { expectedCutAddedPoints } from "../game/expectedCutAddedPoints";
import { expectedHandPoints } from "../game/expectedHandPoints";
import { handPoints } from "../game/handPoints";
import { handToSortedString } from "./handToSortedString.test.common";
import { mockTradeOffClassification } from "../ui/mistakeQueue.test.common";
import { setTableSync } from "../game/expectedCribPointsTableLoader";
/* jscpd:ignore-end */

const EXPECTED_CELL_COUNT = 6;
const EXPECTED_CRIB_POINTS = 1.25;
const EXPECTED_PLAY_POINTS = 0.75;
const TINY_NEGATIVE_EXPECTED_PLAY_POINTS = -0.0047;
/*
 * The smallest positive play delta the shipped table can display: keeping
 * A 9 J K as dealer. It rendered as "+0.00" before the sign was taken from
 * the rounded value.
 */
const TINY_POSITIVE_EXPECTED_PLAY_POINTS = 0.0017;
const HAND_AND_CRIB_POINTS_CELL_INDEX = 3;
const PLAY_POINTS_CELL_INDEX = 4;
const ROUNDING_TO_ZERO_CASES = [
  { expectedPlayPoints: TINY_NEGATIVE_EXPECTED_PLAY_POINTS, name: "negative" },
  { expectedPlayPoints: TINY_POSITIVE_EXPECTED_PLAY_POINTS, name: "positive" },
] as const;
const missingCribPointBreakdown = new Map<string, never>().get("missing");
const CRIB_STARTER_POINTS = [
  {
    expectedCribPoints: EXPECTED_CRIB_POINTS,
    pointBreakdown: missingCribPointBreakdown,
    remainingStarterCount: 4,
    signedExpectedCribPoints: EXPECTED_CRIB_POINTS,
    starterRank: "A",
    starterSuitRelationPoints: [],
  },
] as const;

interface RenderComponentOptions {
  readonly classification?: MistakeClassification | null;
  readonly descriptionId?: string | null;
  readonly expectedPlayPoints?: number;
  readonly highlightTier?: DiscardHighlightTier;
  readonly isEarlierChoice?: boolean;
  readonly rowIndex?: number;
  readonly signedExpectedCribPoints?: number;
}

function setupScenario(sortOrderName: keyof typeof SortOrder) {
  const sortOrder = SortOrder[sortOrderName];
  const dealtHand = dealHand(Math.random);
  const keep = dealtHand.slice(0, CARDS_PER_KEPT_HAND);
  const discard = dealtHand.slice(CARDS_PER_KEPT_HAND);
  const points = handPoints(keep).total;
  const pointsBreakdown = handPoints(keep);
  const expectedPoints = expectedHandPoints(keep, discard).total;
  const expectedNetPoints =
    expectedPoints + EXPECTED_CRIB_POINTS + EXPECTED_PLAY_POINTS;
  const cutAdded = expectedCutAddedPoints(keep, discard);
  const keepString = handToSortedString(keep, sortOrder);
  const discardString = handToSortedString(discard, sortOrder);

  return {
    cutAdded,
    discard,
    discardString,
    expectedNetPoints,
    expectedPoints,
    keep,
    keepString,
    points,
    pointsBreakdown,
    sortOrder,
  };
}

function renderComponentWithScenario(
  scenario: ReturnType<typeof setupScenario>,
  {
    classification = null,
    descriptionId = null,
    expectedPlayPoints = EXPECTED_PLAY_POINTS,
    highlightTier = "none",
    isEarlierChoice = false,
    rowIndex = 0,
    signedExpectedCribPoints = EXPECTED_CRIB_POINTS,
  }: RenderComponentOptions = {},
) {
  setTableSync(
    expectedCribPointsTableData as unknown as ExpectedCribPointsTable,
  );
  const expectedNetPoints =
    scenario.expectedPoints + signedExpectedCribPoints + expectedPlayPoints;

  const scoredKeepDiscard = {
    avgCutAdded15s: scenario.cutAdded.avg15s,
    avgCutAddedFlushes: scenario.cutAdded.avgFlushes,
    avgCutAddedNobs: scenario.cutAdded.avgNobs,
    avgCutAddedPairs: scenario.cutAdded.avgPairs,
    avgCutAddedRuns: scenario.cutAdded.avgRuns,
    cribStarterPoints: CRIB_STARTER_POINTS,
    cutCountsRemaining: scenario.cutAdded.cutCountsRemaining,
    discard: scenario.discard,
    expectedCribPointBreakdown: missingCribPointBreakdown,
    expectedCribPoints: Math.abs(signedExpectedCribPoints),
    expectedHandPoints: scenario.expectedPoints,
    expectedNetPoints,
    expectedPlayPoints: {
      dealer: {
        pointBreakdown: {
          fifteens: 0.25,
          go: 0.2,
          lastCard: 0.15,
          pairs: 0.5,
          runs: 0.4,
          thirtyOnes: 0.25,
        },
        total: 1.75,
      },
      delta: expectedPlayPoints,
      pone: {
        pointBreakdown: {
          fifteens: 0.1,
          go: 0.1,
          lastCard: 0.1,
          pairs: 0.25,
          runs: 0.25,
          thirtyOnes: 0.2,
        },
        total: 1,
      },
    },
    fifteensContributions: scenario.cutAdded.fifteensContributions,
    flushesContributions: scenario.cutAdded.flushesContributions,
    handPoints: scenario.points,
    handPointsBreakdown: scenario.pointsBreakdown,
    keep: scenario.keep,
    nobsContributions: scenario.cutAdded.nobsContributions,
    pairsContributions: scenario.cutAdded.pairsContributions,
    runsContributions: scenario.cutAdded.runsContributions,
    signedExpectedCribPoints,
  };

  const props = {
    ...(typeof classification === "undefined" ? {} : { classification }),
    ...(typeof descriptionId === "undefined" ? {} : { descriptionId }),
    cribRole: CribRole.Dealer,
    highlightTier,
    ...(isEarlierChoice ? { isEarlierChoice } : {}),
    rowIndex,
    scoredKeepDiscard,
    sortOrder: scenario.sortOrder,
  };

  return render(
    <table>
      <tbody>{createElement(ScoredPossibleKeepDiscard, props)}</tbody>
    </table>,
  );
}

const highlightedPresent = (highlightTier: DiscardHighlightTier) => {
  const scenario = setupScenario("Ascending");
  const { container } = renderComponentWithScenario(scenario, {
    highlightTier,
  });
  const rowClass = container.querySelector("tr")?.className ?? "";

  return rowClass.includes("highlighted");
};

const firstRenderedRow = () => screen.getAllByRole("row")[0] as HTMLElement;

const hasBreakdownHeader = () => screen.queryAllByText(/^15s$/u).length > 0;

const toggleMainRow = () => {
  fireEvent.click(firstRenderedRow());
};

describe("calculation component", () => {
  it.each(SORT_ORDER_NAMES)(
    "should render %s ordered keep then discard then the points",
    (sortOrderName) => {
      const scenario = setupScenario(sortOrderName);

      renderComponentWithScenario(scenario);

      const cells = screen.getAllByRole("cell");
      const texts = cells.map((cell) => String(cell.textContent));

      expect(cells).toHaveLength(EXPECTED_CELL_COUNT);
      expect(cells.every(Boolean)).toBe(true);
      expect(texts).toStrictEqual([
        expect.stringMatching(
          new RegExp(
            `${scenario.keepString.replace(/[♣♦♥♠]/gu, "[♣♦♥♠]")}.*\\(${scenario.discardString.replace(/[♣♦♥♠]/gu, "[♣♦♥♠]")}\\).*▸`,
            "u",
          ),
        ),
        scenario.expectedPoints.toFixed(EXPECTED_POINTS_FRACTION_DIGITS),
        `+${EXPECTED_CRIB_POINTS.toFixed(EXPECTED_POINTS_FRACTION_DIGITS)}`,
        (scenario.expectedPoints + EXPECTED_CRIB_POINTS).toFixed(
          EXPECTED_POINTS_FRACTION_DIGITS,
        ),
        `+${EXPECTED_PLAY_POINTS.toFixed(EXPECTED_POINTS_FRACTION_DIGITS)}`,
        scenario.expectedNetPoints.toFixed(EXPECTED_POINTS_FRACTION_DIGITS),
      ]);
    },
  );

  it("should apply highlighted class when tier is chosen", () => {
    expect(highlightedPresent("chosen")).toBe(true);
    expect(highlightedPresent("none")).toBe(false);
  });

  it.each([
    {
      descriptionId: "scored-discard-0-description",
      expectedDescribedBy: "scored-discard-0-description",
      expectedTier: "chosen",
      expectedTitle: "Optimal discard",
      highlightTier: "chosen" as const,
      isEqualBest: false,
      name: "chosen tier with description ID",
    },
    {
      descriptionId: "scored-discard-0-description",
      expectedDescribedBy: "scored-discard-0-description",
      expectedTier: "equal-best",
      expectedTitle: "Equal-best discard",
      highlightTier: "equal-best" as const,
      isEqualBest: true,
      name: "equal-best tier with description ID",
    },
    {
      descriptionId: null,
      expectedDescribedBy: null,
      expectedTier: "chosen",
      expectedTitle: "Optimal discard",
      highlightTier: "chosen" as const,
      isEqualBest: false,
      name: "chosen tier without description ID (standalone)",
    },
    {
      descriptionId: null,
      expectedDescribedBy: null,
      expectedTier: "none",
      expectedTitle: null,
      highlightTier: "none" as const,
      isEqualBest: false,
      name: "none tier",
    },
  ])(
    "renders row for $name with correct class, data attribute, and title",
    ({
      descriptionId,
      expectedDescribedBy,
      expectedTier,
      expectedTitle,
      highlightTier,
      isEqualBest,
    }) => {
      const { container } = renderComponentWithScenario(
        setupScenario("Ascending"),
        { descriptionId, highlightTier },
      );
      const tr = container.querySelector("tr");

      expect({
        ariaDescribedBy: tr?.getAttribute("aria-describedby"),
        ariaDescription: tr?.getAttribute("aria-description"),
        hasEqualBestClass: tr?.className.includes("equalBest"),
        highlightTier: tr?.getAttribute("data-highlight-tier"),
        title: tr?.getAttribute("title"),
      }).toStrictEqual({
        ariaDescribedBy: expectedDescribedBy,
        ariaDescription: null,
        hasEqualBestClass: isEqualBest,
        highlightTier: expectedTier,
        title: expectedTitle,
      });

      expect(
        screen
          .getAllByRole("cell")
          .some((cell) => cell.querySelector("[id]") !== null),
      ).toBe(false);
    },
  );

  it.each([
    {
      expectedAriaLabel: "Earlier drill discard",
      expectedClasses: ["earlierChoice"],
      expectedDataEarlier: "true",
      expectedId: "drill-earlier-choice-row",
      expectedTabIndex: "-1",
      expectedTitle: "Earlier drill discard",
      highlightTier: "none" as const,
      isEarlierChoice: true,
      name: "earlier choice row alone",
    },
    {
      expectedAriaLabel: "Chosen discard matching earlier drill mistake",
      expectedClasses: ["highlighted", "earlierAndChosen"],
      expectedDataEarlier: "true",
      expectedId: "drill-earlier-choice-row",
      expectedTabIndex: "-1",
      expectedTitle: "Optimal discard (also earlier drill discard)",
      highlightTier: "chosen" as const,
      isEarlierChoice: true,
      name: "earlier choice and chosen row (repeated mistake)",
    },
  ])(
    "renders row with earlier choice attributes for $name",
    ({
      expectedAriaLabel,
      expectedClasses,
      expectedDataEarlier,
      expectedId,
      expectedTabIndex,
      expectedTitle,
      highlightTier,
      isEarlierChoice,
    }) => {
      const { container } = renderComponentWithScenario(
        setupScenario("Ascending"),
        { highlightTier, isEarlierChoice },
      );
      const tr = container.querySelector("tr");

      expect({
        ariaLabel: tr?.getAttribute("aria-label"),
        dataIsEarlierChoice: tr?.getAttribute("data-is-earlier-choice"),
        id: tr?.getAttribute("id"),
        tabIndex: tr?.getAttribute("tabIndex"),
        title: tr?.getAttribute("title"),
      }).toStrictEqual({
        ariaLabel: expect.stringContaining(`${expectedAriaLabel}. Keep `),
        dataIsEarlierChoice: expectedDataEarlier,
        id: expectedId,
        tabIndex: expectedTabIndex,
        title: expectedTitle,
      });

      expect(
        expectedClasses.every((className) => tr?.className.includes(className)),
      ).toBe(true);
    },
  );

  it("renders negative signed crib points without a plus sign", () => {
    const scenario = setupScenario("Ascending");

    renderComponentWithScenario(scenario, {
      signedExpectedCribPoints: -EXPECTED_CRIB_POINTS,
    });

    expect(
      screen.getByText(`−${EXPECTED_CRIB_POINTS.toFixed(2)}`),
    ).toBeTruthy();
  });

  it.each(ROUNDING_TO_ZERO_CASES)(
    "renders $name play points that round to zero as an unsigned 0.00",
    ({ expectedPlayPoints }) => {
      const scenario = setupScenario("Ascending");

      renderComponentWithScenario(scenario, { expectedPlayPoints });

      const cells = screen.getAllByRole("cell");

      expect(String(cells[PLAY_POINTS_CELL_INDEX]?.textContent)).toBe("0.00");
    },
  );

  it.each([
    { expectedText: "0.00", name: "a tiny positive", offset: 0.004 },
    { expectedText: "0.00", name: "a tiny negative", offset: -0.004 },
    { expectedText: "−1.25", name: "a negative", offset: -1.25 },
  ])(
    "renders $name hand plus crib total as $expectedText",
    ({ expectedText, offset }) => {
      const scenario = setupScenario("Ascending");

      renderComponentWithScenario(scenario, {
        signedExpectedCribPoints: offset - scenario.expectedPoints,
      });

      const cells = screen.getAllByRole("cell");

      expect(String(cells[HAND_AND_CRIB_POINTS_CELL_INDEX]?.textContent)).toBe(
        expectedText,
      );
    },
  );

  const setupAndRender = () => {
    const scenario = setupScenario("Ascending");
    renderComponentWithScenario(scenario);

    expect(hasBreakdownHeader()).toBe(false);
  };

  it("should expand and collapse when clicked", () => {
    setupAndRender();

    toggleMainRow();

    expect(hasBreakdownHeader()).toBe(true);

    toggleMainRow();

    expect(hasBreakdownHeader()).toBe(false);
  });

  it("should expand and collapse when the expand button is clicked directly", () => {
    setupAndRender();

    const expandButton = screen.getByRole("button", {
      name: /Expand analysis/u,
    });
    fireEvent.click(expandButton);

    expect(hasBreakdownHeader()).toBe(true);

    const collapseButton = screen.getByRole("button", {
      name: /Collapse analysis/u,
    });
    fireEvent.click(collapseButton);

    expect(hasBreakdownHeader()).toBe(false);
  });

  it("should drill into starter details when clicking the hand starter row", () => {
    const scenario = setupScenario("Ascending");
    renderComponentWithScenario(scenario);

    toggleMainRow();

    fireEvent.click(screen.getByRole("button", { name: /\+Cut avg/u }));

    expect(hasBreakdownHeader()).toBe(true);
    expect(screen.getAllByText(/\+Cut avg/u)).toHaveLength(1);
  });

  it.each([
    {
      classification: null,
      expectedTitle: "Optimal discard",
      highlightTier: "chosen" as const,
      name: "optimal discard when highlighted",
    },
    {
      classification: mockTradeOffClassification,
      expectedTitle:
        "Chosen discard (0.10 pts lost): 1.30 Crib gain does not cover 1.40 Hand loss",
      highlightTier: "chosen" as const,
      name: "sub-optimal loss when highlighted and classified",
    },
    {
      classification: {
        ...mockTradeOffClassification,
        netLoss: 0.004,
      },
      expectedTitle:
        "Chosen discard (less than 0.01 pts lost): 1.30 Crib gain does not cover 1.40 Hand loss",
      highlightTier: "chosen" as const,
      name: "sub-optimal loss below 0.005 rendered with less-than precision indicator",
    },
    {
      classification: null,
      expectedTitle: null,
      highlightTier: "none" as const,
      name: "no title when not highlighted",
    },
  ])(
    "should render $name",
    ({ classification, expectedTitle, highlightTier }) => {
      const scenario = setupScenario("Ascending");
      const { container } = renderComponentWithScenario(scenario, {
        classification,
        highlightTier,
      });

      expect(container.querySelector("tr")?.getAttribute("title")).toBe(
        expectedTitle,
      );
    },
  );

  it("should apply evenRow stripe class when rowIndex is odd", () => {
    const scenario = setupScenario("Ascending");
    const { container } = renderComponentWithScenario(scenario, {
      rowIndex: 1,
    });

    expect(container.querySelector("tr")?.className).toContain("mock-evenRow");
  });
});
