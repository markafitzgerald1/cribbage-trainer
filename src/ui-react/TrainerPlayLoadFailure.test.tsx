import "@testing-library/jest-dom";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react";
import {
  renderTrainerWithInitialProps,
  withPlayFlag,
} from "./Trainer.test.common";

jest.mock<typeof import("./PlayBotHand")>("./PlayBotHand", () => {
  throw new Error("Play chunk could not be loaded");
});

describe("private play chunk", () => {
  it("returns to the trainer when the module import rejects", async () => {
    const heading = await withPlayFlag(async () => {
      renderTrainerWithInitialProps({ isSeededSession: true });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "Play is unavailable.",
      );

      fireEvent.click(screen.getByRole("button", { name: "Back to trainer" }));

      return screen.getByRole("heading", { name: "Cribbage Trainer" });
    }, "?play=1");

    expect(heading).toHaveFocus();
  });
});
