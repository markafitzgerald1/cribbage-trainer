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
    version: 1,
  });

describe("the averages before a deal", () => {
  it.each([
    {
      name: "one hand",
      stored: hands(0.5),
      text: /Over your last hand, lost per hand: discard 1\.00.*pegging 0\.50/u,
    },
    {
      name: "only the newest twenty of more",
      stored: hands(...Array<number>(25).fill(0.5)),
      text: /Over your last 20 hands, lost per hand: discard 15\.50.*pegging 0\.50/u,
    },
    {
      name: "several, some not rated",
      stored: hands(0.5, null, 1.5),
      text: /Over your last 3 hands, lost per hand: discard 2\.00.*pegging 1\.00.*every play rated: 2\./u,
    },
  ])("averages $name", ({ stored, text }) => {
    expect(mountWith(stored)).toHaveTextContent(text);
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
