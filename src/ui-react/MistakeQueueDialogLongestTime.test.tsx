import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import {
  createAllMasteredTally,
  createSampleMistakeTally,
} from "./MistakeQueueDialog.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { MistakeQueueDialog } from "./MistakeQueueDialog";
import type { StoredTally } from "../ui/discardTally";
import { render } from "@testing-library/react";
import { setAnalysisTables } from "./Trainer.test.common";

const renderByTime = (tally: StoredTally) => {
  setAnalysisTables();
  return render(
    <MistakeQueueDialog
      initialSortOrder="longestTime"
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

  it("does not celebrate mastered mistakes", () => {
    const { queryByText } = renderByTime(createAllMasteredTally());

    expect(queryByText("All mistake hands mastered!")).toBeNull();
  });
});
