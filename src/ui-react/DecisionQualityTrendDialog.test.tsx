/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import * as classes from "./DecisionQualityTrendDialog.module.css";
import { type StoredTally, discardTallyKey } from "../ui/discardTally";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, within } from "@testing-library/react";
import {
  sequentialDecisions,
  storedTallyOf,
  testDecisionOf,
  withTruncatedSkipHistory,
} from "../ui/discardQualityTrend.test.common";
import { DecisionQualityTrendDialog } from "./DecisionQualityTrendDialog";
import type { DiscardTrendGranularity } from "../ui/discardQualityTrend";
import dialogFixtures from "./DecisionQualityTrendDialog.test.common";
import { noiseAdmission } from "../ui/discardTally.test.common";
/* jscpd:ignore-end */

const sampleTally = dialogFixtures.dialogTally(25);
const tallyWithSkipOnlyPeriod = dialogFixtures.skipOnlyDialogTally();
const emptyTally = dialogFixtures.emptyDialogTally();
const cappedTally = dialogFixtures.cappedDialogTally();
const multiLossTally = dialogFixtures.multiLossDialogTally();

interface RenderDialogOptions {
  readonly initialGranularity?: DiscardTrendGranularity;
  readonly onClose?: () => void;
  readonly onStartDrill?: ((item: unknown) => void) | null;
  readonly show?: boolean;
  readonly tally?: StoredTally | null;
  readonly useStoredTally?: boolean;
}

const renderDialog = ({
  initialGranularity,
  onClose = jest.fn(),
  onStartDrill = null,
  show = true,
  tally = sampleTally,
  useStoredTally = false,
}: RenderDialogOptions = {}) =>
  useStoredTally
    ? render(
        <DecisionQualityTrendDialog
          onClose={onClose}
          onStartDrill={onStartDrill}
          show={show}
        />,
      )
    : render(
        <DecisionQualityTrendDialog
          initialGranularity={initialGranularity}
          onClose={onClose}
          onStartDrill={onStartDrill}
          show={show}
          tally={tally}
        />,
      );

const horizonNotice = /^The chart shows the latest /u;

const clickRadio = (
  rendered: ReturnType<typeof renderDialog>,
  name: RegExp | string,
) => {
  const radio = rendered.getByRole("radio", { name });
  fireEvent.click(radio);
  return radio;
};

type Rendered = ReturnType<typeof renderDialog>;

const clickMarker = (rendered: Rendered, ordinal: number) =>
  fireEvent.click(
    rendered.container.querySelector(
      `[data-decision-ordinal="${ordinal}"]`,
    ) as Element,
  );

const practiceButtonFor = (view: Rendered, ordinal: number) => {
  clickMarker(view, ordinal);
  return view.queryByRole("button", { name: "Practice this hand" });
};

const practiceButton = "Practice this hand";

const clickPractice = (rendered: Rendered) =>
  fireEvent.click(rendered.getByRole("button", { name: practiceButton }));

const practiceFromMarker = (ordinal: number, useStoredTally = false) => {
  const onStartDrill = jest.fn<(item: unknown) => void>();
  const rendered = renderDialog(
    useStoredTally
      ? { onStartDrill, useStoredTally }
      : { onStartDrill, tally: dialogFixtures.practiceReadyDialogTally() },
  );
  clickMarker(rendered, ordinal);
  clickPractice(rendered);
  return onStartDrill;
};

const seedPracticeHistory = () =>
  localStorage.setItem(
    discardTallyKey,
    JSON.stringify(dialogFixtures.practiceReadyDialogTally()),
  );

describe("decision quality trend dialog", () => {
  it.each([
    {
      name: "noise-only",
      tally: storedTallyOf([
        testDecisionOf({ recordedAdmission: noiseAdmission }),
      ]),
    },
    {
      name: "skip-only",
      tally: storedTallyOf([], [{ at: 1_700_000_000_000 }]),
    },
  ])(
    "shows unavailable Best choice summary and row values for $name history",
    ({ tally }) => {
      const view = renderDialog({ tally });
      const table = view.getByRole("table", {
        name: "Recorded decision history",
      });
      const rows = within(table).getAllByRole("row").slice(1);

      expect(
        view.getByText("Best choice", { selector: "span" }).parentElement,
      ).toHaveTextContent("Best choice—");
      expect(
        rows.map((row) => within(row).getAllByRole("cell")[3]?.textContent),
      ).toStrictEqual(["—"]);
      expect(view.container).not.toHaveTextContent("NaN%");
    },
  );

  it("renders nothing when closed", () => {
    const closedView = renderDialog({ show: false });

    expect(closedView.container.textContent).toBe("");
  });

  it("renders summary metrics, controls, chart, and breakdown table when open", () => {
    const { getAllByText, getByRole } = renderDialog();

    expect(
      getByRole("heading", { name: "Decision quality over time" }),
    ).toBeInTheDocument();
    expect(getAllByText("Decisions").length).toBeGreaterThan(0);
    expect(getByRole("group", { name: "Granularity" })).toBeInTheDocument();
    expect(getByRole("group", { name: "Crib role" })).toBeInTheDocument();
    expect(getByRole("group", { name: /trend chart/iu })).toBeInTheDocument();
  });

  it("lists rolling batches newest first while chart markers stay chronological", () => {
    const { getByRole } = renderDialog();
    const table = getByRole("table", { name: "Recorded decision history" });
    const chart = getByRole("group", { name: /trend chart/iu });

    expect(
      within(table)
        .getAllByRole("cell", { name: /^Decisions /u })
        .map((cell) => cell.textContent),
    ).toStrictEqual(["Decisions 6–25", "Decisions 1–5"]);

    const markers = within(chart).getAllByRole("button");

    expect(markers[0]).toHaveAccessibleName(/^Decision #2,/u);
    expect(markers.at(-1)).toHaveAccessibleName(/^Decision #24,/u);
  });

  it("switches granularity when time frame radio buttons are clicked", () => {
    const rendered = renderDialog();

    const dayRadio = clickRadio(rendered, "Day");

    expect(dayRadio).toBeChecked();

    const weekRadio = clickRadio(rendered, "Week");

    expect(weekRadio).toBeChecked();

    const monthRadio = clickRadio(rendered, "Month");

    expect(monthRadio).toBeChecked();

    const rollingRadio = clickRadio(rendered, "Rolling 20");

    expect(rollingRadio).toBeChecked();
  });

  it("switches role filter when crib role radio buttons are clicked", () => {
    const rendered = renderDialog();

    const dealerRadio = clickRadio(rendered, "Dealer");

    expect(dealerRadio).toBeChecked();

    const poneRadio = clickRadio(rendered, "Pone");

    expect(poneRadio).toBeChecked();

    const allRadio = clickRadio(rendered, "All roles");

    expect(allRadio).toBeChecked();
  });

  it.each(["Dealer", "Pone"])(
    "shows skipped hands as unavailable when filtering to %s",
    (role) => {
      const view = renderDialog();
      const skipped = view.getByText("Skipped", { selector: "span" });
      const table = view.getByRole("table", {
        name: "Recorded decision history",
      });

      expect(skipped.parentElement).toHaveTextContent("Skipped1 (3.8%)");

      clickRadio(view, role);

      expect(skipped.parentElement).toHaveTextContent("Skipped—");
      expect(
        within(table)
          .getAllByRole("row")
          .slice(1)
          .map((row) => within(row).getAllByRole("cell").at(-1)?.textContent),
      ).toStrictEqual(["—"]);

      clickRadio(view, "All roles");

      expect(skipped.parentElement).toHaveTextContent("Skipped1 (3.8%)");
    },
  );

  it.each([
    { expectedCalls: 1, key: "Escape" },
    { expectedCalls: 0, key: "Enter" },
  ])("handles $key keydown to close or keep open", ({ expectedCalls, key }) => {
    const onClose = jest.fn();
    renderDialog({ onClose });

    fireEvent.keyDown(document, { key });

    expect(onClose).toHaveBeenCalledTimes(expectedCalls);
  });

  it("calls onClose when Close modal button is clicked", () => {
    const onClose = jest.fn();
    const { getByRole } = renderDialog({ onClose });
    const closeBtn = getByRole("button", { name: "Close modal" });

    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("displays horizon notice when tally reaches record cap", () => {
    const { getByText } = renderDialog({ tally: cappedTally });

    expect(getByText(/retain up to 10,000 entries/iu)).toBeInTheDocument();
  });

  it("renders cleanly with empty tally", () => {
    const { getAllByRole, getByRole, getByText } = renderDialog({
      tally: emptyTally,
    });

    expect(
      getByText("No discard decisions recorded yet for this view."),
    ).toBeInTheDocument();
    expect(getAllByRole("note")).toHaveLength(1);
    expect(
      getByRole("note", { name: "Recorded loss overall unavailable" })
        .textContent,
    ).toBe("—");
  });

  it("renders periods with skipped hands and no decisions in day view", () => {
    const { getAllByRole, getByRole } = renderDialog({
      initialGranularity: "day",
      tally: tallyWithSkipOnlyPeriod,
    });

    expect(getAllByRole("note")).toHaveLength(3);
    expect(
      getByRole("note", {
        name: "Recorded loss overall: 0.50 points per discard",
      }),
    ).toHaveTextContent("0.50");
    expect(
      getByRole("note", {
        name: /^Recorded loss for .+: 0\.50 points per discard$/u,
      }),
    ).toHaveTextContent("0.50");
    expect(
      getByRole("note", { name: /^Recorded loss for .+ unavailable$/u }),
    ).toHaveTextContent("—");
  });

  it("reads from storage helper when tally prop is omitted", () => {
    const { getByRole } = renderDialog({ useStoredTally: true });

    expect(
      getByRole("heading", { name: "Decision quality over time" }),
    ).toBeInTheDocument();
  });

  it("renders optimal loss pill class for optimal decisions", () => {
    const { getByText } = renderDialog({
      initialGranularity: "day",
      tally: multiLossTally,
    });

    expect(getByText("0.00")).toHaveClass(classes.lossPillOptimal);
    expect(getByText("0.15")).toHaveClass(classes.lossPill);
    expect(getByText("0.15")).not.toHaveClass(classes.lossPillOptimal);
  });

  it.each(["Rolling 20", "Rolling 50"])(
    "shows 'latest N of M' on %s when it plots fewer than recorded",
    (granularity) => {
      const view = renderDialog({ tally: dialogFixtures.dialogTally(120) });

      clickRadio(view, granularity);
      const notice = view.getByText(horizonNotice);

      expect(notice).toBeVisible();
      expect(notice).toHaveTextContent(
        "The chart shows the latest 100 of 120 decisions.",
      );
    },
  );

  it.each(["Dealer", "Day"])(
    "drops 'latest N of M' after choosing %s, which leaves none out",
    (choice) => {
      const view = renderDialog({ tally: dialogFixtures.dialogTally(120) });

      expect(view.getByText(horizonNotice)).toBeVisible();

      clickRadio(view, choice);

      expect(view.queryByText(horizonNotice)).toBeNull();
    },
  );

  it("starts a drill on the hand behind a tapped chart mistake", () => {
    expect(practiceFromMarker(1)).toHaveBeenCalledWith(
      expect.objectContaining({ handKey: "5H,6H,7H,8H,9H,10H|Dealer" }),
    );
  });

  it("omits the chart practice button when onStartDrill is left to default", () => {
    // Rendered directly, bypassing renderDialog's explicit null prop.
    // The component's own onStartDrill default is what hides the button here.
    const rendered = render(
      <DecisionQualityTrendDialog
        onClose={jest.fn()}
        show
        tally={dialogFixtures.practiceReadyDialogTally()}
      />,
    );

    expect(practiceButtonFor(rendered, 1)).toBeNull();
  });

  it("does not resurrect an evicted practice item after the detail opens", () => {
    seedPracticeHistory();
    const onStartDrill = jest.fn();
    const view = renderDialog({ onStartDrill, useStoredTally: true });
    clickMarker(view, 1);

    expect(
      view.getByRole("button", { name: practiceButton }),
    ).toBeInTheDocument();

    localStorage.clear();
    clickPractice(view);

    expect(onStartDrill).not.toHaveBeenCalled();
  });

  it("resolves the practice hand from stored history when no tally prop", () => {
    seedPracticeHistory();
    const onStartDrill = practiceFromMarker(1, true);
    localStorage.clear();

    expect(onStartDrill).toHaveBeenCalledWith(
      expect.objectContaining({ handKey: "5H,6H,7H,8H,9H,10H|Dealer" }),
    );
  });
});

const chartName = { name: /trend chart/u };
const getTrendChart = (view: Rendered) => view.getByRole("group", chartName);
const openLongTrend = () =>
  renderDialog({ tally: dialogFixtures.dialogTally(620) });

const changeRange = (view: Rendered, value: string) =>
  fireEvent.change(view.getByRole("combobox", { name: "Range" }), {
    target: { value },
  });

const preSkipHistoryNote =
  "The chart includes decisions from before the retained skipped-hand history.";

describe("quality trend range", () => {
  it("shows older recorded decisions in All even if skipped history starts later", () => {
    const at = 1_700_000_000_000;
    const tally = withTruncatedSkipHistory(
      storedTallyOf([testDecisionOf({ at })], [{ at: at + 1 }]),
    );
    const view = renderDialog({ tally });

    expect(view.queryByRole("group", chartName)).toBeNull();

    changeRange(view, "all");

    expect(getTrendChart(view)).toHaveAccessibleDescription(
      /^Trend chart with 1 decisions/u,
    );
    expect(view.getByText(preSkipHistoryNote)).toBeVisible();
  });

  it("shows the skip-history note only when the chart or its averages use earlier decisions", () => {
    const startAt = 1_700_000_000_000;
    const records = sequentialDecisions(600, "range", { interval: 1, startAt });
    const tally = withTruncatedSkipHistory(
      storedTallyOf(records, [{ at: startAt + 52 }]),
    );
    const view = renderDialog({ tally });

    changeRange(view, "500");

    expect(getTrendChart(view)).toHaveAccessibleDescription(
      /most recent 500 of 600/u,
    );
    expect(view.queryByText(preSkipHistoryNote)).toBeNull();

    // The first plotted mean starts at decision #52 for Rolling 50.
    clickRadio(view, "Rolling 50");

    expect(view.getByText(preSkipHistoryNote)).toBeVisible();
  });

  it("has no chart for a wider range with only skipped hands", () => {
    const view = renderDialog({
      tally: storedTallyOf([], [{ at: 1_700_000_000_000 }]),
    });

    changeRange(view, "500");

    expect(view.queryByRole("group", chartName)).toBeNull();
  });

  it("defaults to Last 100 and closes marker details on a wider range", () => {
    const view = openLongTrend();
    const chart = getTrendChart(view);
    const detail = () =>
      view.queryByRole("region", { name: /decision #.* detail/iu });
    const markers = within(chart).getAllByRole("button");

    expect(view.getByRole("combobox", { name: "Range" })).toHaveValue("100");

    fireEvent.click(markers[0] as Element);

    expect(detail()).toBeVisible();

    changeRange(view, "500");

    expect(detail()).toBeNull();

    changeRange(view, "100");

    expect(within(chart).getAllByRole("button")).toHaveLength(markers.length);
    expect(detail()).toBeNull();
  });

  it.each([
    { description: /most recent 500 of 620/u, range: "500" },
    { description: /620 decisions \(20-decision/u, range: "all" },
  ])("draws a line without markers for $range", ({ range, description }) => {
    const view = openLongTrend();
    const chart = getTrendChart(view);
    changeRange(view, range);

    expect(chart).toHaveAccessibleDescription(description);
    expect(chart.querySelector("path")).toBeInTheDocument();
    expect(chart.querySelector("circle, [data-decision-recency]")).toBeNull();
  });

  it("remembers the rolling range while showing calendar granularity", () => {
    const view = openLongTrend();
    const range = view.getByRole("combobox", { name: "Range" });

    changeRange(view, "all");
    clickRadio(view, "Week");

    expect(range).not.toBeInTheDocument();

    clickRadio(view, "Rolling 50");

    expect(getTrendChart(view)).toHaveAccessibleDescription(
      /620 decisions \(50-decision/u,
    );
  });
});
