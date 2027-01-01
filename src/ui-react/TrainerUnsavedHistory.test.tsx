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
  Array.from(view.container.querySelectorAll("p")).filter(
    (paragraph) => paragraph.textContent === HISTORY_UNSAVED_NOTICE,
  ).length;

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
    spy.mockRestore();
    await deal();
    await wait(1);
    const again = refuseWrites();
    await deal();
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
    const { region, spy, view } = await dealWithRefusedWrites();
    await waitOutTheDelay();
    spy.mockRestore();
    await deal();
    await waitOutTheDelay();
    const shown = notices(view);
    finish(spy);

    expect([shown, region.textContent]).toStrictEqual([0, ""]);
  });
});
