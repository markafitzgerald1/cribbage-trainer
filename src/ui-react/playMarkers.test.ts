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

// A break has no text, so it is named by its tag.
const describeNodes = (parent: Element) =>
  [...parent.childNodes].map((node) => node.textContent || node.nodeName);

// The shards the screen's tests play cannot reach these lists of ranks.
describe("a marker naming several ranks", () => {
  it("gives a level ten the smaller type", () => {
    expect(markKing(new Map([["KH", { level: ["10", "Q"] }]]))).toHaveClass(
      "mock-long",
    );
  });

  it("shows and speaks three level ranks", () => {
    const marker = markKing(new Map([["KH", { level: ["6", "J", "Q"] }]]));

    expect(marker).toHaveTextContent(/^=6,J,Q$/u);
    expect(marker).toHaveAccessibleName(
      "6, J, and Q were level with your play of K of hearts: show in analysis",
    );
  });

  // A list too long for the card goes under its heading, with no space.
  it.each([
    {
      best: ["4"],
      nodes: ["best ", "4"],
      size: "mock-best",
      spoken: "4",
      text: "best 4",
    },
    {
      best: ["10"],
      nodes: ["best ", "10"],
      size: "mock-best mock-long",
      spoken: "10",
      text: "best 10",
    },
    {
      best: ["4", "J"],
      nodes: ["best ", "4,J"],
      size: "mock-best mock-long",
      spoken: "4 or J",
      text: "best 4,J",
    },
    {
      best: ["10", "K"],
      nodes: ["best", "BR", "10,K"],
      size: "mock-best mock-long",
      spoken: "10 or K",
      text: "best10,K",
    },
  ])(
    "shows the best of a loss as $text",
    ({ best, nodes, size, spoken, text }) => {
      const marker = markKing(new Map([["KH", { best, cost: 53 }]]));

      expect(marker).toHaveTextContent(`−0.53${text}`);

      const line = marker.querySelector("small")!;

      expect(describeNodes(line)).toStrictEqual(nodes);
      expect(line).toHaveAttribute("class", size);
      expect(marker).toHaveAccessibleName(
        `Lost 0.53 points playing K of hearts, the best was ${spoken}: show in analysis`,
      );
    },
  );
});
