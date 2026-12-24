/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import * as cribLoader from "../game/expectedCribPointsTableLoader";
import { act, screen, waitFor } from "@testing-library/react";
import {
  clickIndices,
  setAnalysisTables,
  startTrainerWithEmptyTally,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import type { ExpectedCribPointsTable } from "../game/expectedCribPoints";
import expectedCribPointsTable from "../game/expectedCribPointsTable.json";
/* jscpd:ignore-end */

// Testing Library's one-second default is not governed by jest's testTimeout, and scoring a hand can overrun it on a loaded machine.
const waitUnderLoad = { timeout: 8000 };

const FAILED = "The analysis failed to load. Retry is available.";

const loadedCribTable = () =>
  Promise.resolve(
    expectedCribPointsTable as unknown as ExpectedCribPointsTable,
  );

const failingLoad = () =>
  jest
    .fn<typeof cribLoader.loadTable>()
    .mockRejectedValue(new Error("offline"));

const discardWithCribLoad = async (load: typeof cribLoader.loadTable) => {
  const { user, view } = startTrainerWithEmptyTally({});
  cribLoader.setTableSync(null);
  // The regions have to be in the page before their text changes, or nothing is announced.
  const status = screen.getByRole("status");
  const alert = screen.getByRole("alert");
  const spy = jest.spyOn(cribLoader, "loadTable").mockImplementation(load);
  await clickIndices(view.getAllByRole, [0, 1], user);
  return { alert, spy, status, user, view };
};

const findRetry = () =>
  screen.findByRole("button", { name: "Retry" }, waitUnderLoad);

// The first load fails, and the second is whatever Retry is to meet.
const discardThenRetry = async (retried: typeof cribLoader.loadTable) => {
  const rendered = await discardWithCribLoad(
    failingLoad()
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementation(retried),
  );
  await rendered.user.click(await findRetry());
  return rendered;
};

const discardThenSlowRetry = async () => {
  const held: { reject?: () => void } = {};
  // One promise for every caller, as the real loader shares a load in flight.
  const slow = new Promise<ExpectedCribPointsTable>((_resolve, reject) => {
    held.reject = () => {
      reject(new Error("offline"));
    };
  });
  const rendered = await discardThenRetry(() => slow);
  return { ...rendered, held };
};

const restore = (spy: { readonly mockRestore: () => void }) => {
  spy.mockRestore();
  setAnalysisTables();
};

const untilAnnounced = (region: HTMLElement, text: RegExp | string) =>
  waitFor(() => {
    expect(region).toHaveTextContent(text);
  }, waitUnderLoad);

const recordTexts = (region: HTMLElement) => {
  const texts: string[] = [];
  new MutationObserver(() => {
    texts.push(region.textContent);
  }).observe(region, { characterData: true, childList: true, subtree: true });
  return texts;
};

describe("announcing the analysis load to a screen reader", () => {
  it("says the analysis is loading, after the card toggle has had its turn", async () => {
    const { spy, status } = await discardWithCribLoad(() => Promise.race([]));

    const atOnce = status.textContent;
    await untilAnnounced(status, "Loading the analysis");
    restore(spy);

    expect(atOnce).toBe("");
  });

  it("puts a load failure in the alert region, not the polite one", async () => {
    const { alert, spy, status } = await discardWithCribLoad(failingLoad());

    await untilAnnounced(alert, FAILED);
    restore(spy);

    expect(status).toHaveTextContent("");
  });

  it("returns focus to Retry, which says why, and announces a repeat failure", async () => {
    const { alert, spy, user } = await discardWithCribLoad(failingLoad());
    await untilAnnounced(alert, FAILED);
    const texts = recordTexts(alert);

    await user.click(await findRetry());
    await waitFor(() => {
      expect(texts).toStrictEqual(["", FAILED]);
    }, waitUnderLoad);
    const retry = await findRetry();
    restore(spy);

    expect(retry).toHaveFocus();
    expect(retry).toHaveAccessibleDescription("Failed to load analysis.");
  });

  it("gives the verdict and moves focus to the analysis once Retry succeeds", async () => {
    const { alert, spy, status, view } =
      await discardThenRetry(loadedCribTable);

    await untilAnnounced(status, /optimal|points/iu);
    restore(spy);

    expect(alert).toHaveTextContent("");
    expect(view.getByRole("table").closest("figure")).toHaveFocus();
  });

  it("leaves focus alone when it has moved on before a slow Retry fails", async () => {
    const { held, spy, view } = await discardThenSlowRetry();
    const card = view.getAllByRole("checkbox")[0]!;
    card.focus();

    held.reject!();
    await findRetry();
    restore(spy);

    expect(card).toHaveFocus();
  });

  it("leaves focus alone after Back or Forward overtakes a slow Retry", async () => {
    const { held, spy } = await discardThenSlowRetry();

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    held.reject!();
    await findRetry();
    restore(spy);

    expect(document.body).toHaveFocus();
  });
});
