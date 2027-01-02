/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import { recordTexts, startTrainerWithEmptyTally } from "./Trainer.test.common";
import { HISTORY_UNSAVED_NOTICE } from "../ui/recordedHistory";
import { LOAD_ANNOUNCEMENT_DELAY_MS } from "./useAnalysisAnnouncement";
import { refuseWrites } from "../ui/discardTally.test.common";
/* jscpd:ignore-end */

const deal = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Deal" }));
    await Promise.resolve();
  });
};

const announcer = (container: HTMLElement) =>
  container.querySelector("[data-history-saving]")!;

const wait = (milliseconds: number) =>
  act(() => jest.advanceTimersByTimeAsync(milliseconds));

const waitOutTheDelay = () => wait(LOAD_ANNOUNCEMENT_DELAY_MS);

const dealWithRefusedWrites = async () => {
  jest.useFakeTimers();
  const { view } = startTrainerWithEmptyTally({});
  const region = announcer(view.container);
  const spy = refuseWrites();
  await deal();
  return { region, spy, view };
};

const finish = (spy: { readonly mockRestore: () => void }) => {
  jest.useRealTimers();
  spy.mockRestore();
};

const notices = (view: { readonly container: HTMLElement }) =>
  Array.from(view.container.querySelectorAll("p")).filter((paragraph) =>
    paragraph.textContent.includes(HISTORY_UNSAVED_NOTICE),
  ).length;

// Saving works for one hand, then is refused again.
const workThenFail = async (spy: { readonly mockRestore: () => void }) => {
  spy.mockRestore();
  await deal();
  const again = refuseWrites();
  await deal();
  return again;
};

const finishReading = ({
  region,
  spy,
  view,
}: Awaited<ReturnType<typeof dealWithRefusedWrites>>) => {
  const read = [notices(view), region.textContent];
  finish(spy);
  return read;
};

describe("history that is not being saved", () => {
  it("is said on screen", async () => {
    const { spy, view } = await dealWithRefusedWrites();
    const shown = notices(view);
    finish(spy);

    expect(shown).toBe(1);
  });

  it("is announced once, after the Deal press has had its turn", async () => {
    const { region, spy } = await dealWithRefusedWrites();
    await wait(LOAD_ANNOUNCEMENT_DELAY_MS - 1);
    const beforeTheDelay = region.textContent;
    const texts = recordTexts(region);
    await waitOutTheDelay();
    await deal();
    await waitOutTheDelay();
    finish(spy);

    expect([beforeTheDelay, ...texts]).toStrictEqual([
      "",
      HISTORY_UNSAVED_NOTICE,
    ]);
  });

  it("is announced again when saving fails soon after working", async () => {
    const { region, spy } = await dealWithRefusedWrites();
    await waitOutTheDelay();
    const texts = recordTexts(region);
    const again = await workThenFail(spy);
    await waitOutTheDelay();
    finish(again);

    expect(texts).toStrictEqual(["", HISTORY_UNSAVED_NOTICE]);
  });

  it("is announced politely", async () => {
    const { region, spy } = await dealWithRefusedWrites();
    finish(spy);

    expect(region).toHaveAttribute("aria-live", "polite");
  });

  it("stops being said once saving works again", async () => {
    const started = await dealWithRefusedWrites();
    await waitOutTheDelay();
    started.spy.mockRestore();
    await deal();
    await waitOutTheDelay();

    expect(finishReading(started)).toStrictEqual([0, ""]);
  });
});

const dismiss = () => {
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
};

const dealAndDismiss = async () => {
  const started = await dealWithRefusedWrites();
  await waitOutTheDelay();
  dismiss();
  return started;
};

describe("a dismissed history notice", () => {
  // Catches: the button hides nothing, or dismissing stores a flag in the storage that may be blocked.
  it("is hidden, with nothing stored to remember it", async () => {
    const { spy, view } = await dealWithRefusedWrites();
    await waitOutTheDelay();
    const writes = spy.mock.calls.length;
    dismiss();
    const read = [notices(view), spy.mock.calls.length - writes];
    finish(spy);

    expect(read).toStrictEqual([0, 0]);
  });

  // Catches: focus is lost to the body when the button disappears.
  it("leaves focus on the tally it was in", async () => {
    const { spy } = await dealAndDismiss();
    finish(spy);

    expect(document.activeElement).toContainElement(
      screen.getByText("Discards"),
    );
  });

  // Catches: the next refused hand brings it back, or dismissing also silences the announcement.
  it("stays hidden while saving still fails, and stays announced", async () => {
    const started = await dealAndDismiss();
    await deal();

    expect(finishReading(started)).toStrictEqual([0, HISTORY_UNSAVED_NOTICE]);
  });

  // Catches: dismissal is never forgotten.
  it("is shown again when saving fails after working", async () => {
    const { spy, view } = await dealAndDismiss();
    const again = await workThenFail(spy);
    const shown = notices(view);
    finish(again);

    expect(shown).toBe(1);
  });
});
