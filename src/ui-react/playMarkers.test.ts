import "@testing-library/jest-dom/jest-globals";
import { Rank, Suit, createCard } from "../game/Card";
import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { renderPlayMarker } from "./playMarkers";

// The shards the screen's tests play cannot level three ranks with a play.
describe("a marker for three level ranks", () => {
  it("shows and speaks all three", () => {
    render(
      renderPlayMarker(
        { card: createCard(Rank.KING, Suit.HEARTS), name: "K of hearts" },
        new Map([["KH", { level: ["6", "J", "Q"] }]]),
      ),
    );

    const marker = screen.getByRole("button");

    expect(marker).toHaveTextContent(/^=6,J,Q$/u);
    expect(marker).toHaveAccessibleName(
      "6, J, and Q were level with your play of K of hearts: show in analysis",
    );
  });
});
