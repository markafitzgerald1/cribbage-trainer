/* jscpd:ignore-start */
import {
  SIX_HEARTS_HAND,
  renderTrainerWithInitialProps,
  withPlayFlag,
} from "./Trainer.test.common";
import { botHandDeal, botShard } from "../game/botHand.test.common";
import { configure, fireEvent, screen, within } from "@testing-library/react";
import type { BotShardLookup } from "../game/botHand";
import { CribRole } from "../game/expectedCribPoints";
import { createPolicyShardLoader } from "../game/pegPolicyShardLoader";
import { dealBotHand } from "../game/botHandDeal";
import { jest } from "@jest/globals";
import { parseHand } from "../game/Card";
import userEvent from "@testing-library/user-event";
/* jscpd:ignore-end */

// Playing a hand and then opening the trainer can overrun the usual second on a loaded machine.
const allowSlowSteps = () => configure({ asyncUtilTimeout: 8000 });

const linkedHandProps = {
  initialCards: parseHand(SIX_HEARTS_HAND),
  initialCribRole: CribRole.Pone,
};

// Specs using these mock both modules, so a hand never waits on the network.
export const openPlayEntry = async (
  props: Parameters<typeof renderTrainerWithInitialProps>[0] = {},
  getShard = jest.fn<BotShardLookup>(() => botShard),
) => {
  allowSlowSteps();
  const forHand = jest.fn<ReturnType<typeof createPolicyShardLoader>>(
    () => getShard,
  );
  jest.mocked(createPolicyShardLoader).mockReturnValue(forHand);
  jest.mocked(dealBotHand).mockResolvedValue(botHandDeal);
  renderTrainerWithInitialProps({
    ...linkedHandProps,
    ...props,
  });
  const play = within(
    await screen.findByRole("region", { name: "Play a hand" }),
  );
  fireEvent.click(play.getByRole("button", { name: "Deal" }));
  await play.findByRole("group", { name: "Your deal" });
  return { forHand, getShard, play };
};

// As after reloading a hand opened from play: only the entry behind it is a play one.
export const reloadLinkedHand = (
  props: Parameters<typeof renderTrainerWithInitialProps>[0] = {},
) => {
  allowSlowSteps();
  const linkedSearch = `?seed=check&hand=${SIX_HEARTS_HAND}&role=pone`;
  window.history.pushState(null, "", linkedSearch);
  return renderTrainerWithInitialProps({
    ...linkedHandProps,
    ...props,
  });
};

// The notice, if it is still there once a hand is open in the trainer again.
export const noticeAfterForward = (notice: string) =>
  withPlayFlag(async () => {
    reloadLinkedHand();
    window.history.back();
    await screen.findByText(notice);
    window.history.forward();
    await screen.findByRole("heading", { name: "Cribbage Trainer" });
    return screen.queryByText(notice);
  });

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
