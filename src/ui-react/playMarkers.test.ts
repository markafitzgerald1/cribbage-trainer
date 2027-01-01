import "@testing-library/jest-dom/jest-globals";
import { type PlayMarks, renderPlayMarker } from "./playMarkers";
import { Rank, Suit, createCard } from "../game/Card";
import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react";

const markKing = (mark: PlayMarks) => {
  render(
    renderPlayMarker(
      { card: createCard(Rank.KING, Suit.HEARTS), name: "K of hearts" },
      mark,
    ),
  );
  return screen.getByRole("button");
};

// The shards the screen's tests play cannot reach these lists of ranks.
describe("a marker naming several ranks", () => {
  it("shows and speaks three level ranks", () => {
    const marker = markKing(new Map([["KH", { level: ["6", "J", "Q"] }]]));

    expect(marker).toHaveTextContent(/^=6,J,Q$/u);
    expect(marker).toHaveAccessibleName(
      "6, J, and Q were level with your play of K of hearts: show in analysis",
    );
  });

  // A list too long for the card goes under its heading, with no space.
  it.each([
    { best: ["4", "J"], breaks: 0, spoken: "4 or J", text: "best 4,J" },
    { best: ["10", "K"], breaks: 1, spoken: "10 or K", text: "best10,K" },
  ])("shows the best of a loss as $text", ({ best, breaks, spoken, text }) => {
    const marker = markKing(new Map([["KH", { best, cost: 53 }]]));

    expect(marker).toHaveTextContent(`−0.53${text}`);
    // The only element inside the line is its break.
    expect(marker.querySelector("small")!.childElementCount).toBe(breaks);
    expect(marker).toHaveAccessibleName(
      `Lost 0.53 points playing K of hearts, the best was ${spoken}: show in analysis`,
    );
  });
});
