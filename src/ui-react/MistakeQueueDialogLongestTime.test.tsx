import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import {
  MistakeQueueDialog,
  type MistakeQueueDialogProps,
} from "./MistakeQueueDialog";
import {
  createAllMasteredTally,
  createSampleMistakeTally,
} from "./MistakeQueueDialog.test.common";
import {
  createMockTally,
  createTestMistakeRecord,
} from "../ui/mistakeQueue.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react";
import { setAnalysisTables } from "./Trainer.test.common";

const SORT_NOTE =
  "Includes timed best choices as well as mistakes, slowest first. Start drill is off for this sort.";

const createTimedTally = () =>
  createMockTally({
    records: [
      createTestMistakeRecord({ decisionActiveMs: 1 }),
      createTestMistakeRecord({
        decisionActiveMs: 2,
        expectedPointsLoss: 0,
        handKey: "QS,2C,3C,4C,5C,6C|Pone",
        isOptimal: true,
      }),
    ],
  });

const renderByTime = (
  tally: MistakeQueueDialogProps["tally"],
  initialSortOrder: MistakeQueueDialogProps["initialSortOrder"] = "longestTime",
) => {
  setAnalysisTables();
  return render(
    <MistakeQueueDialog
      initialSortOrder={initialSortOrder}
      initialStatusFilter="active"
      onClose={jest.fn()}
      onStartAutoDrill={jest.fn()}
      show
      tally={tally}
    />,
  );
};

describe("mistake queue sorted by longest time", () => {
  it("offers no loss grading and no automatic drill", () => {
    const { getByRole, queryByRole } = renderByTime(createSampleMistakeTally());

    expect(queryByRole("group", { name: "Loss severity" })).toBeNull();
    expect(getByRole("button", { name: "Start drill" })).toBeDisabled();
  });

  it("labels only the timed best choice and says the sort includes them", () => {
    const { getAllByText, getByText } = renderByTime(createTimedTally());

    expect(getByText(SORT_NOTE)).toBeInTheDocument();
    expect(getAllByText("Best choice")).toHaveLength(1);
    expect(getAllByText("Best choice")[0]?.closest("div")).toHaveTextContent(
      "Recorded cost: 0.00 points",
    );
  });

  it.each(["priority", "highestLoss", "mostRecent"] as const)(
    "drops the note and the best choice under the %s sort",
    (sort) => {
      const { queryByText } = renderByTime(createTimedTally(), sort);

      expect(queryByText(SORT_NOTE)).toBeNull();
      expect(queryByText("Best choice")).toBeNull();
    },
  );

  it("does not celebrate mastered mistakes", () => {
    const { queryByText } = renderByTime(createAllMasteredTally());

    expect(queryByText("All mistake hands mastered!")).toBeNull();
  });
});
