import * as tables from "../analysis/analysis.test.common";
import {
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { bindTrainingChoice } from "../ui/trainingTelemetry";
import { render } from "@testing-library/react";
import { reviewedHand } from "../game/botHand.test.common";
import { setTableSync as setCribTable } from "../game/expectedCribPointsTableLoader";
import { setTableSync as setPlayTable } from "../game/expectedPlayPointsTableLoader";

const noPolicy = () => null;

const offline = () => {
  throw new Error("Offline");
};

jest.mock<typeof import("../game/expectedCribPointsUncertainty.json")>(
  "../game/expectedCribPointsUncertainty.json",
  () => offline(),
);
jest.mock<typeof import("../game/expectedPlayPointsUncertainty.json")>(
  "../game/expectedPlayPointsUncertainty.json",
  () => offline(),
);

describe("post-hand review telemetry", () => {
  it("reports no failed load, even once the trainer's choice is back", async () => {
    clearAnalyticsChoice();
    window.dataLayer = [];
    setCribTable(tables.expectedCribPointsTable);
    setPlayTable(tables.expectedPlayPointsTable);
    const { findByText } = render(
      <HandReview
        hand={reviewedHand}
        lookup={noPolicy}
        sortOrder={SortOrder.Descending}
        tryId="try"
      />,
    );
    const unbind = bindTrainingChoice(storeAnalyticsChoice(true));
    try {
      // The exact loss shows only after both noise files have failed.
      await findByText(/^Sub-optimal: /u);
    } finally {
      unbind();
    }

    expect(window.dataLayer).toStrictEqual([]);
  });
});
