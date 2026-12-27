import "@testing-library/jest-dom/jest-globals";
import { click, mountPlayBotHand } from "./PlayBotHand.test.common";
import { describe, expect, it } from "@jest/globals";
import { botShard } from "../game/botHand.test.common";
import { playLossesKey } from "../ui/playLosses";
import { screen } from "@testing-library/react";

const mountWith = (stored: string | null) => {
  localStorage.clear();
  if (stored !== null) {
    localStorage.setItem(playLossesKey, stored);
  }
  mountPlayBotHand(() => botShard);
  return screen.queryByRole("region", { name: "Recent hands against the bot" });
};

const hands = (...losses: readonly (number | null)[]) =>
  JSON.stringify({
    items: losses.map((pegging, index) => ({
      discard: index + 1,
      id: `${index}`,
      pegging,
    })),
    version: 2,
  });

const explicitHands = (
  items: readonly {
    readonly discard: number;
    readonly pegging: number | null;
  }[],
) =>
  JSON.stringify({
    items: items.map((entry, index) => ({ ...entry, id: `${index}` })),
    version: 2,
  });

describe("the averages before a deal", () => {
  it.each([
    {
      name: "one hand",
      stored: hands(0.5),
      text: /Over your last hand, lost per hand: discard 1\.00.*pegging 0\.50/u,
    },
    {
      name: "the newest twenty beside all 25 stored",
      stored: hands(...Array<number>(25).fill(0.5)),
      text: /Over your last 20 hands, lost per hand: discard 15\.50.*pegging 0\.50.*Over your last 25 hands, lost per hand: discard 13\.00.*pegging 0\.50/u,
    },
    {
      name: "different pegging averages and rated counts across last 20 and stored",
      stored: explicitHands([
        ...Array.from({ length: 4 }, () => ({ discard: 0, pegging: 0.4 })),
        { discard: 5, pegging: null },
        ...Array.from({ length: 16 }, () => ({ discard: 1, pegging: 0.9 })),
        ...Array.from({ length: 4 }, () => ({ discard: 6, pegging: null })),
      ]),
      text: /Over your last 20 hands, lost per hand: discard 2\.00.*pegging 0\.90.*every play rated: 16\.Over your last 25 hands, lost per hand: discard 1\.80.*pegging 0\.80.*every play rated: 20\./u,
    },
    {
      name: "1,000 stored hands",
      stored: explicitHands([
        ...Array.from({ length: 980 }, () => ({ discard: 0, pegging: 0 })),
        ...Array.from({ length: 20 }, () => ({ discard: 1, pegging: 1 })),
      ]),
      text: /Over your last 20 hands, lost per hand: discard 1\.00.*pegging 1\.00.*Over your last 1,000 hands, lost per hand: discard 0\.02.*pegging 0\.02/u,
    },
    {
      name: "several, some not rated",
      stored: hands(0.5, null, 1.5),
      text: /Over your last 3 hands, lost per hand: discard 2\.00.*pegging 1\.00.*every play rated: 2\./u,
    },
  ])("averages $name", ({ stored, text }) => {
    expect(mountWith(stored)).toHaveTextContent(text);
  });

  it("shows only the one figure with exactly 20 hands", () => {
    const region = mountWith(hands(...Array<number>(20).fill(0.5)));

    expect(region).toHaveTextContent(
      /Over your last 20 hands, lost per hand: discard 10\.50.*pegging 0\.50/u,
    );
    expect(region).not.toHaveTextContent(
      /last [\d,]+ hands.*last [\d,]+ hands/iu,
    );
  });

  it.each([
    { name: "none is stored", stored: null },
    { name: "the list is empty", stored: hands() },
    { name: "the stored text is not a record", stored: "not JSON" },
    {
      name: "a newer version wrote the record",
      stored: JSON.stringify({
        items: [{ discard: 1, id: "0", pegging: 0 }],
        version: 3,
      }),
    },
  ])("shows nothing when $name", ({ stored }) => {
    expect(mountWith(stored)).not.toBeInTheDocument();
  });

  it("takes them away once a hand is dealt", () => {
    const before = mountWith(hands(0.5));
    click("Deal");

    expect(before).not.toBeInTheDocument();
  });
});
