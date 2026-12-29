/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import {
  DECISION_QUALITY_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  acceptedMeasurementsKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  SIX_HEARTS_HAND,
  clickBackToTrainer,
  eventCalls,
  renderTrainerWithInitialProps,
  setAnalysisTables,
  startTelemetryCapture,
  withPlayFlag,
} from "./Trainer.test.common";
import {
  cutPlay,
  finishPegging,
  openPlayEntry,
  playClicker,
} from "./TrainerPlayEntry.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { discardTallyKey, readTallyForDisplay } from "../ui/discardTally";
import { fireEvent, screen } from "@testing-library/react";
import type { BotShardLookup } from "../game/botHand";
import { PONE } from "../game/pegging";
import type { TrackEvent } from "../ui/trackEvent";
import { botShard } from "../game/botHand.test.common";
import { createSampleMistakeTally } from "./MistakeQueueDialog.test.common";
import { ownHandKey } from "../ui/ownHandKey";
import { parseHand } from "../game/Card";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");
jest.mock("../game/pegPolicyShardLoader");
jest.mock<{ readonly PRIVACY_POLICY_VERSION: string }>(
  "../ui/privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);

const storePlayConsent = (allowPlay: boolean) => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  const grants = allowPlay
    ? [DECISION_QUALITY_MEASUREMENT, PLAY_EVENTS_MEASUREMENT]
    : [DECISION_QUALITY_MEASUREMENT];
  localStorage.setItem(acceptedMeasurementsKey, grants.join(","));
  return readAnalyticsChoice();
};

const blockPolicyVersionRead = () => {
  const read = Reflect.get<Storage, "getItem">(Storage.prototype, "getItem");
  return jest
    .spyOn(Storage.prototype, "getItem")
    .mockImplementation(function blocked(this: Storage, key: string) {
      if (key === answeredPolicyVersionKey) {
        throw new Error("blocked");
      }
      return read.call(this, key);
    });
};

const capturePlayFunnel = async (allowPlay: boolean) => {
  const choice = storePlayConsent(allowPlay);
  const trackEvent = jest.fn<TrackEvent>();
  const loadGoogleAnalytics = jest.fn();
  const shard = jest
    .fn<BotShardLookup>(() => botShard)
    .mockReturnValueOnce(null);
  // The mocked deal loads no tables, and the discard rating needs them.
  setAnalysisTables();
  try {
    await withPlayFlag(async () => {
      const { play } = await openPlayEntry(
        { loadGoogleAnalytics, trackEvent },
        shard,
      );
      const click = playClicker(play);
      await cutPlay(click);
      await play.findByRole("alert");
      await click("Try again");
      await finishPegging(play, click);
    });

    return { choice, loadGoogleAnalytics, trackEvent };
  } finally {
    clearAnalyticsChoice();
  }
};

const blockLegacyConsentRemoval = () =>
  jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new Error("blocked");
  });

const pegWithUnreadableConsent = async (
  blockStorage: () => { mockRestore: () => void },
) => {
  storePlayConsent(true);
  const spy = blockStorage();
  const loadTag = jest.fn();
  try {
    return await withPlayFlag(async () => {
      const { play } = await openPlayEntry({ loadGoogleAnalytics: loadTag });
      await cutPlay(playClicker(play));
      const prompt = await play.findByText(/^Your play\. Count 10\./u);
      const loads = loadTag.mock.calls.filter(([consented]) => consented);
      return { loads: loads.length, shown: prompt.textContent };
    });
  } finally {
    spy.mockRestore();
    clearAnalyticsChoice();
  }
};

const eventsAroundBotFailure = async (afterDeal: () => unknown) => {
  const trackEvent = jest.fn<TrackEvent>();
  try {
    await withPlayFlag(async () => {
      const missingShard = jest.fn<BotShardLookup>(() => null);
      const { play } = await openPlayEntry({ trackEvent }, missingShard);
      afterDeal();

      await cutPlay(playClicker(play));
      await play.findByRole("alert");
    });
  } finally {
    clearAnalyticsChoice();
  }
  return trackEvent.mock.calls.map(([, name]) => name);
};

describe("trainer play entry", () => {
  it("defers recovery of an expired trainer decision until the trainer opens", async () => {
    const tally = createSampleMistakeTally();
    const pendingTally = {
      ...tally,
      records: tally.records.map((record) => ({
        ...record,
        at: 1,
        recencyAt: 1,
        recordedAdmission: "pending",
      })),
    };
    localStorage.setItem(discardTallyKey, JSON.stringify(pendingTally));
    const pendingCount = () =>
      readTallyForDisplay().records.filter(
        (record) => record.recordedAdmission === "pending",
      ).length;
    const remaining = await withPlayFlag(async () => {
      try {
        expect(pendingCount()).toBeGreaterThan(0);

        renderTrainerWithInitialProps({ isSeededSession: true });
        await screen.findByRole("region", { name: "Play a hand" });

        expect(pendingCount()).toBe(pendingTally.records.length);

        clickBackToTrainer();
        return pendingCount();
      } finally {
        localStorage.removeItem(discardTallyKey);
      }
    });

    expect(remaining).toBe(0);
  });

  it.each(["?play=1", "?seed=check&play=1"])(
    "preserves another tab's open trainer hand at %s",
    async (search) => {
      const marker = "another-tab|AS,2S,3S,4S,5S,6S|dealer";
      localStorage.setItem(ownHandKey, marker);
      const storedMarker = await withPlayFlag(async () => {
        renderTrainerWithInitialProps({
          isSeededSession: new URLSearchParams(search).has("seed"),
        });
        await screen.findByRole("region", { name: "Play a hand" });

        return localStorage.getItem(ownHandKey);
      }, search).finally(() => {
        localStorage.removeItem(ownHandKey);
      });

      expect(storedMarker).toBe(marker);
    },
  );

  it.each([
    {
      cards: null,
      discards: null,
      exposures: 0,
      name: "fresh deal",
      search: "?play=1",
    },
    {
      cards: parseHand(SIX_HEARTS_HAND),
      discards: parseHand("2H,3H"),
      exposures: 1,
      name: "complete deep link",
      search: `?hand=${SIX_HEARTS_HAND}&discard=2H,3H&play=1`,
    },
  ])(
    "starts trainer telemetry only on return for a $name",
    async ({ cards, discards, exposures, search }) => {
      const trackEvent = startTelemetryCapture(true);
      storePlayConsent(false);
      const loadGoogleAnalytics = jest.fn();
      setAnalysisTables();
      const shown = await withPlayFlag(async () => {
        try {
          renderTrainerWithInitialProps({
            initialCards: cards,
            initialDiscards: discards,
            loadGoogleAnalytics,
            trackEvent,
          });
          await screen.findByRole("region", { name: "Play a hand" });

          expect(trackEvent.mock.calls.map(([, name]) => name)).toStrictEqual(
            [],
          );
          expect(loadGoogleAnalytics).not.toHaveBeenCalled();

          clickBackToTrainer();

          expect(loadGoogleAnalytics).toHaveBeenCalledWith(true);
          expect(eventCalls(trackEvent, "hand_started")).toHaveLength(1);

          return eventCalls(trackEvent, "analysis_shown");
        } finally {
          clearAnalyticsChoice();
          localStorage.removeItem(ownHandKey);
        }
      }, search);

      expect(shown).toHaveLength(exposures);
    },
  );

  it("keeps the complete play funnel silent without the named grant", async () => {
    const { loadGoogleAnalytics, trackEvent } = await capturePlayFunnel(false);

    expect(loadGoogleAnalytics).not.toHaveBeenCalled();
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("reports each play step once when the measurement is live and accepted", async () => {
    const { choice, loadGoogleAnalytics, trackEvent } =
      await capturePlayFunnel(true);
    const openingId = trackEvent.mock.calls.at(0)?.[2].tryId;
    const tryId = trackEvent.mock.calls.at(1)?.[2].tryId;

    expect(tryId).toMatch(/^[\da-f-]{36}$/u);
    expect(tryId).not.toBe(openingId);
    expect(loadGoogleAnalytics).toHaveBeenCalledWith(true);
    expect(loadGoogleAnalytics.mock.invocationCallOrder.at(0)).toBeLessThan(
      trackEvent.mock.invocationCallOrder.at(0) as number,
    );
    expect(trackEvent.mock.calls).toStrictEqual([
      [choice, "play_opened", { source: "url", tryId: openingId }],
      [choice, "play_hand_started", { seat: "dealer", tryId }],
      [choice, "play_discarded", { seat: "dealer", tryId }],
      [choice, "play_error", { stage: "bot_policy", tryId }],
      [
        choice,
        "play_hand_completed",
        {
          botPeggingPoints: 1,
          botTotalPoints: expect.any(Number) as unknown as number,
          playerPeggingPoints: 3,
          playerTotalPoints: expect.any(Number) as unknown as number,
          seat: "dealer",
          tryId,
        },
      ],
      [
        choice,
        "play_discard_rated",
        {
          expectedPointsLoss: expect.closeTo(3.96, 2) as unknown as number,
          schemaVersion: 1,
          seat: "dealer",
          tableId: expect.any(String) as unknown as string,
          tryId,
        },
      ],
    ]);
  });

  it.each([
    { blockStorage: blockPolicyVersionRead, failure: "version cannot be read" },
    { blockStorage: blockLegacyConsentRemoval, failure: "cannot be cleared" },
  ])(
    "keeps the hand going without the tag when the consent record $failure",
    async ({ blockStorage }) => {
      await expect(
        pegWithUnreadableConsent(blockStorage),
      ).resolves.toStrictEqual({
        loads: 0,
        shown: expect.stringMatching(/Count 10/u),
      });
    },
  );

  it("checks consent again after the attempt starts", async () => {
    storePlayConsent(true);

    await expect(
      eventsAroundBotFailure(() => storeAnalyticsChoice(false)),
    ).resolves.toStrictEqual(["play_opened", "play_hand_started"]);
  });

  it("reports a later bot failure for a hand dealt before the grant", async () => {
    clearAnalyticsChoice();

    await expect(
      eventsAroundBotFailure(() => storePlayConsent(true)),
    ).resolves.toContain("play_error");
  });

  it("loads the bot lookup for the cut hand and returns to the normalized trainer URL", async () => {
    const returnedSearch = await withPlayFlag(async () => {
      const { forHand, getShard, play } = await openPlayEntry();

      expect(forHand).not.toHaveBeenCalled();

      await cutPlay(playClicker(play));
      await play.findByText(/^Your play\. Count 10\./u);

      expect(forHand).toHaveBeenCalledWith("5_5_9_Q", "6_J_K_K");
      expect(getShard).toHaveBeenCalledWith(PONE, "5_5_9_Q");

      fireEvent.click(
        play.getByRole("button", { name: "Back to discard trainer" }),
      );

      expect(
        screen.getByRole("heading", { name: "Cribbage Trainer" }),
      ).toHaveFocus();

      return window.location.search;
    }, `?seed=check&hand=${SIX_HEARTS_HAND}&role=pone&play=1`);

    expect(returnedSearch).toBe(
      `?seed=check&hand=${SIX_HEARTS_HAND}&role=pone&sort=descending&analysis-sort=net`,
    );
  });
});
