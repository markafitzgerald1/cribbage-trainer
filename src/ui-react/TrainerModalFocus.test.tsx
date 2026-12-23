/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import { describe, expect, it, jest } from "@jest/globals";
import { render, screen, within } from "@testing-library/react";
import { DecisionQualityTrendDialog } from "./DecisionQualityTrendDialog";
import dialogFixtures from "./DecisionQualityTrendDialog.test.common";
import { startTrainerWithEmptyTally } from "./Trainer.test.common";
import userEvent from "@testing-library/user-event";
/* jscpd:ignore-end */

const dialog = () => screen.getByRole("dialog", { name: "Enter cards" });

const inDialog = (name: string) =>
  within(dialog()).getByRole("button", { name });

const closeButton = () => inDialog("Close modal");

const lastCard = () =>
  within(within(dialog()).getByRole("group", { name: "Card choices" }))
    .getAllByRole("button")
    .at(-1) as HTMLElement;

const openEnterCards = async () => {
  const { user } = startTrainerWithEmptyTally({});
  const opener = screen.getByRole("button", { name: "Enter cards" });
  opener.focus();
  await user.keyboard("{Enter}");
  return { opener, user };
};

describe("keyboard focus around the Enter cards dialog", () => {
  it("moves into the dialog when it opens", async () => {
    await openEnterCards();

    expect(dialog()).toHaveFocus();
  });

  it.each([
    { end: closeButton, shift: false, start: lastCard, way: "past the end" },
    { end: lastCard, shift: true, start: closeButton, way: "past the start" },
    { end: lastCard, shift: true, start: dialog, way: "back from the dialog" },
  ])("wraps a Tab $way", async ({ end, shift, start }) => {
    const { user } = await openEnterCards();
    // With no card chosen every card is a tab stop, whatever hand was dealt.
    await user.click(inDialog("Clear"));

    start().focus();
    await user.tab({ shift });

    expect(end()).toHaveFocus();
  });

  it("brings focus back in when it has strayed", async () => {
    const { user } = await openEnterCards();

    dialog().blur();
    await user.tab();

    expect(closeButton()).toHaveFocus();
  });

  it("returns to the button that opened it when it closes", async () => {
    const { opener, user } = await openEnterCards();

    await user.keyboard("{Escape}");

    expect(opener).toHaveFocus();
  });
});

describe("keyboard focus in the Quality trend dialog", () => {
  it("lets Tab go on to the history table that scrolls", async () => {
    const view = render(
      <DecisionQualityTrendDialog
        initialGranularity="day"
        onClose={jest.fn()}
        show
        tally={dialogFixtures.dialogTally(1)}
      />,
    );
    view.getByText("About these figures").focus();

    await userEvent.setup().tab();

    expect(
      view.getByRole("region", { name: "History table rows" }),
    ).toHaveFocus();
  });
});
