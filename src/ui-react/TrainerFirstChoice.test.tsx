import "@testing-library/jest-dom";
import * as cribLoader from "../game/expectedCribPointsTableLoader";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import {
  clickTrainerButton,
  setAnalysisTables,
  startTrainerWithEmptyTally,
  withHeldCribTable,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { readDiscardTally, readTallyForDisplay } from "../ui/discardTally";
import { CribRole } from "../game/expectedCribPoints";
import { SortOrder } from "../ui/SortOrder";
import type { Uncertainty } from "../game/uncertaintySidecar";
import { claimSkip } from "../ui/skippedHandKeys";
import { parseHand } from "../game/Card";
import { shippedCribUncertainty } from "../game/cribUncertaintyLoader";
import { storeAnalyticsChoice } from "../ui/analyticsConsent";
import { validCribDocument } from "../game/uncertaintySidecar.test.common";

const startOnDealtHand = () => {
  storeAnalyticsChoice(false);
  startTrainerWithEmptyTally({
    generateRandomNumber: jest.fn(() => 0).mockReturnValueOnce(0.3),
    initialSortOrder: SortOrder.DealOrder,
  });
};

const toggleCard = (index: number) =>
  fireEvent.click(screen.getAllByRole("checkbox")[index]!);

const discardParam = () =>
  new URLSearchParams(window.location.search).get("discard");

const completeDiscard = () => {
  toggleCard(0);
  toggleCard(1);

  expect(screen.getByText("Loading analysis...")).toBeInTheDocument();

  return discardParam();
};

// Swaps one of the two discarded cards for another.
const changeDiscard = () => {
  toggleCard(1);
  toggleCard(2);
};

// Scoring can outlast the one-second default on a loaded machine.
const patiently = { timeout: 10_000 };

const awaitAnalysis = () => screen.findByRole("table", {}, patiently);

const recordedChoices = () =>
  readTallyForDisplay().records.map(({ discardKey, isPractice }) => ({
    discardKey,
    isPractice,
  }));

const authentic = (discardKey: string | null) => ({
  discardKey,
  isPractice: false,
});

// The sidecar behind the noise verdict, so that a scored decision stays pending until released.
const withHeldCribUncertainty = async (
  run: (release: () => void) => Promise<void>,
) => {
  const held: { release?: () => void } = {};
  const document = new Promise<Uncertainty | null>((resolve) => {
    held.release = () => {
      shippedCribUncertainty.setUncertaintySync(validCribDocument());
      resolve(shippedCribUncertainty.getUncertaintySync());
    };
  });
  const spy = jest
    .spyOn(shippedCribUncertainty, "loadUncertainty")
    .mockReturnValue(document);
  try {
    await run(() => held.release?.());
  } finally {
    spy.mockRestore();
    setAnalysisTables();
  }
};

// Completes a hand's first discard before the means arrive, and does `after` before they do.
const decideWhileLoading = async (
  after: () => unknown = () => null,
  arrived: () => Promise<unknown> = awaitAnalysis,
  // Runs on the started trainer, before its cards read what is loaded.
  prepare: () => void = () => null,
) => {
  startOnDealtHand();
  prepare();
  let first: string | null = null;
  await withHeldCribTable(async () => {
    first = completeDiscard();
    await after();
  }, arrived);
  return first;
};

// Completes a discard on the dealt hand whose load fails, then deals on.
const dealOnAfterFailedLoad = async (
  // Done on the next hand while loading still fails.
  onNextHand: () => Promise<unknown> = () => Promise.resolve(),
) => {
  startOnDealtHand();
  const spy = jest
    .spyOn(cribLoader, "loadTable")
    .mockRejectedValue(new Error("offline"));
  try {
    cribLoader.setTableSync(null);
    toggleCard(0);
    toggleCard(1);
    const first = discardParam();

    await screen.findByText("Failed to load analysis.", {}, patiently);
    clickTrainerButton(/^Deal$/u);
    await onNextHand();
    return first;
  } finally {
    spy.mockRestore();
    setAnalysisTables();
  }
};

const awaitRecordsToContain = (discardKey: string | null) =>
  waitFor(() => {
    expect(recordedChoices()).toContainEqual(authentic(discardKey));
  }, patiently);

// The record of a discard chosen at one time and scored at another.
const recordScoredLater = async (chosenAt: number, writtenAt: number) => {
  const clock = jest.spyOn(Date, "now").mockReturnValue(chosenAt);
  try {
    await decideWhileLoading(() => clock.mockReturnValue(writtenAt));
    return readTallyForDisplay().records[0];
  } finally {
    clock.mockRestore();
  }
};

describe("a discard completed while the analysis is still loading", () => {
  it("is the one recorded when it is changed before the means arrive", async () => {
    const first = await decideWhileLoading(changeDiscard);

    expect(recordedChoices()).toStrictEqual([authentic(first)]);
    expect(discardParam()).not.toBe(first);
    await expect(
      screen.findByText(
        "Your first discard counted. Changes now are practice.",
        {},
        patiently,
      ),
    ).resolves.toBeInTheDocument();
  });

  // A duplicated tab shares the hand, and could deal it away before this one scores it.
  it("leaves another tab no skip to charge while it waits", async () => {
    let isChargeable = true;
    await decideWhileLoading(() => {
      isChargeable = claimSkip("3D,AC,2C,3C,4C,5C|Dealer");
    });

    expect(recordedChoices()).toStrictEqual([authentic(discardParam())]);
    expect(isChargeable).toBe(false);
  });

  it("is not held on a hand opened from its web address", async () => {
    storeAnalyticsChoice(false);
    startTrainerWithEmptyTally({
      initialCards: parseHand("AH,2C,3D,4S,5H,6C"),
      initialCribRole: CribRole.Dealer,
    });
    await withHeldCribTable(() => {
      completeDiscard();
      changeDiscard();
    }, awaitAnalysis);

    expect(recordedChoices()).toStrictEqual([
      { discardKey: discardParam(), isPractice: true },
    ]);
  });

  // Shown again when it scores, the choice is written by the board rather than its own scorer.
  it("keeps its decision time and sort order when chosen again", async () => {
    const elapsed = jest.spyOn(performance, "now").mockReturnValue(1000);
    try {
      startOnDealtHand();
      const [one, other, third] = screen.getAllByRole("checkbox");
      const toggle = (...cards: readonly (HTMLElement | undefined)[]) =>
        cards.forEach((card) => fireEvent.click(card!));
      await withHeldCribTable(() => {
        elapsed.mockReturnValue(4000);
        toggle(one, other);
        elapsed.mockReturnValue(90_000);
        toggle(other, third);
        fireEvent.click(screen.getByRole("radio", { name: "Descending" }));
        toggle(third, other);
      }, awaitAnalysis);
    } finally {
      elapsed.mockRestore();
    }

    expect(readTallyForDisplay().records).toStrictEqual([
      expect.objectContaining({
        decisionActiveMs: 3000,
        sortOrder: "deal-order",
      }),
    ]);
  });

  it("stays authentic through Deal then Back before it is scored", async () => {
    const first = await decideWhileLoading(async () => {
      const completed = window.location.search;
      clickTrainerButton(/^Deal$/u);
      window.history.back();
      await waitFor(() => {
        expect(window.location.search).toBe(completed);
      }, patiently);
    });

    expect(readDiscardTally(Date.now()).skippedHands).toBe(0);
    expect(recordedChoices()).toStrictEqual([authentic(first)]);
  });

  it("is recorded for a hand dealt away before the means arrive", async () => {
    const first = await decideWhileLoading(
      () => clickTrainerButton(/^Deal$/u),
      () =>
        waitFor(() => {
          expect(readTallyForDisplay().records).not.toStrictEqual([]);
        }, patiently),
    );

    expect(recordedChoices()).toStrictEqual([authentic(first)]);
    expect(readDiscardTally(Date.now())).toMatchObject({
      decisions: 1,
      skippedHands: 0,
    });
  });

  it("stays the decision while its noise figures are still loading", async () => {
    let first: string | null = null;

    await withHeldCribUncertainty(async (release) => {
      // Hidden only now, because starting the trainer puts the figures back.
      first = await decideWhileLoading(
        () => null,
        awaitAnalysis,
        () => shippedCribUncertainty.setUncertaintySync(null),
      );

      expect(readTallyForDisplay().records[0]).toHaveProperty(
        "recordedAdmission",
        "pending",
      );

      changeDiscard();
      await act(async () => {
        release();
        await Promise.resolve();
      });
    });

    expect(recordedChoices()).toStrictEqual([authentic(first)]);
    expect(readTallyForDisplay().records[0]).not.toHaveProperty(
      "recordedAdmission",
      "pending",
    );
  });

  it("is recorded once the means load on a later hand's retry", async () => {
    const first = await dealOnAfterFailedLoad(() => {
      toggleCard(0);
      toggleCard(1);
      return screen.findByText("Failed to load analysis.", {}, patiently);
    });

    clickTrainerButton(/^Retry$/u);
    await awaitRecordsToContain(first);

    expect(recordedChoices()).toHaveLength(2);
  });

  it("is retried when a later hand scores after the board moved on", async () => {
    const first = await dealOnAfterFailedLoad();

    await withHeldCribTable(
      () => {
        completeDiscard();
        clickTrainerButton(/^Deal$/u);
      },
      () => awaitRecordsToContain(first),
    );

    expect(recordedChoices()).toHaveLength(2);
  });

  // A second session counts a pending verdict's deadline from this stamp.
  it("is stamped when it is written rather than when it was chosen", async () => {
    const chosenAt = Date.now();
    const writtenAt = chosenAt + 60_000;

    await expect(
      recordScoredLater(chosenAt, writtenAt),
    ).resolves.toHaveProperty("at", writtenAt);
  });
});
