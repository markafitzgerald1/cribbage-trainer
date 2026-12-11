/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import * as cribLoader from "../game/expectedCribPointsTableLoader";
import {
  clickIndices,
  setAnalysisTables,
  startTrainerWithEmptyTally,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { screen, waitFor } from "@testing-library/react";
import type { ExpectedCribPointsTable } from "../game/expectedCribPoints";
import expectedCribPointsTable from "../game/expectedCribPointsTable.json";
/* jscpd:ignore-end */

// Testing Library's one-second default is not governed by jest's testTimeout, and scoring a hand can overrun it on a loaded machine.
const waitUnderLoad = { timeout: 8000 };

const loadedCribTable = () =>
  Promise.resolve(
    expectedCribPointsTable as unknown as ExpectedCribPointsTable,
  );

const discardWithCribLoad = async (load: typeof cribLoader.loadTable) => {
  const { user, view } = startTrainerWithEmptyTally({});
  cribLoader.setTableSync(null);
  // The region has to be in the page before its text changes, or nothing is announced.
  const region = screen.getByRole("status");
  const spy = jest.spyOn(cribLoader, "loadTable").mockImplementation(load);
  await clickIndices(view.getAllByRole, [0, 1], user);
  return { region, spy, user };
};

const restore = (spy: { readonly mockRestore: () => void }) => {
  spy.mockRestore();
  setAnalysisTables();
};

const untilAnnounced = (region: HTMLElement, text: RegExp) =>
  waitFor(() => {
    expect(region).toHaveTextContent(text);
  }, waitUnderLoad);

describe("announcing the analysis load to a screen reader", () => {
  it("says the analysis is loading", async () => {
    const { region, spy } = await discardWithCribLoad(() => Promise.race([]));

    restore(spy);

    expect(region).toHaveTextContent("Loading the analysis");
  });

  it("says that it failed, then gives the verdict once Retry succeeds", async () => {
    const load = jest
      .fn<typeof cribLoader.loadTable>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementation(loadedCribTable);
    const { region, spy, user } = await discardWithCribLoad(load);

    await untilAnnounced(region, /failed/u);
    const failure = region.textContent;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await untilAnnounced(region, /optimal|points/iu);
    restore(spy);

    expect([failure, region.textContent]).toStrictEqual([
      "The analysis failed to load. Retry is available.",
      expect.stringMatching(/optimal|points/iu),
    ]);
  });
});
