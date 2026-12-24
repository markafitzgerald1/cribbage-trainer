/* jscpd:ignore-start */
import {
  SIX_HEARTS_HAND,
  renderTrainerWithInitialProps,
} from "./Trainer.test.common";
import { botHandDeal, botShard } from "../game/botHand.test.common";
import { fireEvent, screen, within } from "@testing-library/react";
import type { BotShardLookup } from "../game/botHand";
import { CribRole } from "../game/expectedCribPoints";
import { createPolicyShardLoader } from "../game/pegPolicyShardLoader";
import { dealBotHand } from "../game/botHandDeal";
import { jest } from "@jest/globals";
import { parseHand } from "../game/Card";
import userEvent from "@testing-library/user-event";
/* jscpd:ignore-end */

// Specs using these mock both modules, so a hand never waits on the network.
export const openPlayEntry = async (
  props: Parameters<typeof renderTrainerWithInitialProps>[0] = {},
  getShard = jest.fn<BotShardLookup>(() => botShard),
) => {
  const forHand = jest.fn<ReturnType<typeof createPolicyShardLoader>>(
    () => getShard,
  );
  jest.mocked(createPolicyShardLoader).mockReturnValue(forHand);
  jest.mocked(dealBotHand).mockResolvedValue(botHandDeal);
  renderTrainerWithInitialProps({
    initialCards: parseHand(SIX_HEARTS_HAND),
    initialCribRole: CribRole.Pone,
    ...props,
  });
  const play = within(
    await screen.findByRole("region", { name: "Play a hand" }),
  );
  fireEvent.click(play.getByRole("button", { name: "Deal" }));
  await play.findByRole("group", { name: "Your deal" });
  return { forHand, getShard, play };
};

type PlayRegion = Awaited<ReturnType<typeof openPlayEntry>>["play"];

export const playClicker = (play: PlayRegion) => {
  const user = userEvent.setup();
  return (name: string) => user.click(play.getByRole("button", { name }));
};

export const cutPlay = async (click: ReturnType<typeof playClicker>) => {
  await click("Discard 2 of hearts");
  await click("Discard 3 of hearts");
  await click("Discard and cut");
};

export async function finishPegging(
  play: PlayRegion,
  click: ReturnType<typeof playClicker>,
) {
  const pegAt = async (count: number, card: string) => {
    await play.findByText(new RegExp(`^Your play\\. Count ${count}\\.`, "u"));
    await click(`Play ${card}`);
  };
  await pegAt(10, "K of hearts");
  await pegAt(25, "6 of hearts");
  await pegAt(9, "K of clubs");
  await pegAt(0, "J of hearts");
  await play.findByRole("region", { name: "Hand complete" });
}
