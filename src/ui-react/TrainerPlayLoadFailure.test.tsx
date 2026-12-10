import "@testing-library/jest-dom";
import { describe, expect, it, jest } from "@jest/globals";
import { returnFromPlayAfter } from "./Trainer.test.common";
import { screen } from "@testing-library/react";

jest.mock<typeof import("./PlayBotHand")>("./PlayBotHand", () => {
  throw new Error("Play chunk could not be loaded");
});

describe("private play chunk", () => {
  it("returns to the trainer when the module import rejects", async () => {
    const heading = await returnFromPlayAfter(async () => {
      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "Play is unavailable.",
      );
      expect(
        screen.getByRole("button", { name: "Back to trainer" }),
      ).toHaveFocus();
    });

    expect(heading).toHaveFocus();
  });
});
