import "@testing-library/jest-dom/jest-globals";
import { type BotHandDeal, dealBotHand } from "../game/botHandDeal";
import {
  PLAY_EVENTS_MEASUREMENT,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
} from "../ui/analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlayBotHand } from "./PlayBotHand";
import type { TrackEvent } from "../ui/trackEvent";
import { TrainerEntry } from "./TrainerEntry";
import { botHandDeal } from "../game/botHand.test.common";
import { hasPlayFlag } from "../ui/urlAnalysisState";
import { watchArtifactLoad } from "../ui/trainingTelemetry";

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

/* jscpd:ignore-start */
// Later than any release, so a grant covers every measurement.
jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({
    PRIVACY_POLICY_VERSION: "9999-12-31",
  }),
);
jest.mock("../game/botHandDeal");
/* jscpd:ignore-end */

const playScreen = () => screen.queryByRole("region", { name: "Play a hand" });

const mountEntry = (trackEvent: TrackEvent) => {
  render(
    <TrainerEntry
      generateRandomNumber={Math.random}
      loadGoogleAnalytics={() => null}
      trackEvent={trackEvent}
    />,
  );
};

const grantPlay = () => {
  storeAnalyticsChoice(true);
  storeMeasurementAccepted(PLAY_EVENTS_MEASUREMENT);
};

const mountFresh = (address: string) => {
  const trackEvent = jest.fn();
  clearAnalyticsChoice();
  window.history.replaceState(null, "", address);
  mountEntry(trackEvent);
  return trackEvent;
};

const reportedNames = (trackEvent: jest.Mock) =>
  trackEvent.mock.calls.map(([, name]) => name);

const mountTrainer = () => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  mountEntry(() => null);
};

const playAndReturn = async () => {
  click("Play a hand");
  await screen.findByRole("button", { name: "Back to discard trainer" });
  click("Back to discard trainer");
  await waitFor(() => {
    expect(playScreen()).not.toBeInTheDocument();
  });
};

const firstCard = () => screen.getAllByRole<HTMLInputElement>("checkbox")[0]!;

const openedSources = async (address: string, open: () => void) => {
  const trackEvent = jest.fn();
  localStorage.clear();
  storeAnalyticsChoice(true);
  window.history.replaceState(null, "", address);
  mountEntry(trackEvent);
  open();
  await screen.findByRole("button", { name: "Deal" });
  localStorage.clear();
  return trackEvent.mock.calls
    .filter(([, name]) => name === "play_opened")
    .map(([, , params]) => (params as { source: string }).source);
};

describe("the way into playing a hand", () => {
  it("opens play from the discard trainer and steps back to it", async () => {
    mountTrainer();
    const trainerAddress = window.location.search;
    const { length } = window.history;

    click("Play a hand");
    await screen.findByRole("button", { name: "Back to discard trainer" });

    expect(hasPlayFlag(window.location.search)).toBe(true);
    expect(window.history).toHaveLength(length + 1);

    click("Back to discard trainer");

    await waitFor(() => {
      expect(window.location.search).toBe(trainerAddress);
    });

    // Kept, hidden, so that a hand in play is there on the next visit.
    expect(playScreen()).not.toBeInTheDocument();

    expect(document.querySelector('[aria-label="Play a hand"]')).toHaveProperty(
      "hidden",
      true,
    );
  });

  it("keeps the trainer's board over a visit", async () => {
    mountTrainer();
    const card = firstCard();
    fireEvent.click(card);

    await playAndReturn();

    expect(card).toBeInTheDocument();
    expect(card.checked).toBe(false);
  });

  it("moves focus to the heading of a screen shown again", async () => {
    mountTrainer();
    await playAndReturn();
    const trainerHeading = screen.getByRole("heading", {
      name: "Cribbage Trainer",
    });

    expect(trainerHeading).toHaveFocus();

    click("Play a hand");

    expect(playScreen()).toContainElement(
      document.activeElement as HTMLElement,
    );
  });

  it("shows play the order last chosen in the trainer", async () => {
    mountTrainer();
    await playAndReturn();
    fireEvent.click(screen.getByTitle("Ascending Sort"));
    jest.mocked(dealBotHand).mockResolvedValue(botHandDeal);
    click("Play a hand");
    click("Deal");
    const checked = await screen.findAllByRole("radio", { checked: true });

    expect(checked.map(({ id }) => id.split("-").at(-1))).toStrictEqual([
      "Ascending",
    ]);
  });

  it("reports play opened by the button", async () => {
    const opened = await openedSources("/", () => {
      click("Play a hand");
    });

    expect(opened).toStrictEqual(["button"]);
  });

  it("reports play opened by the url", async () => {
    const opened = await openedSources("/?play=1", () => null);

    expect(opened).toStrictEqual(["url"]);
  });

  it("counts every opening from the button", async () => {
    const trackEvent = mountFresh("/");
    grantPlay();
    await playAndReturn();
    click("Play a hand");
    await screen.findByRole("button", { name: "Deal" });
    clearAnalyticsChoice();

    expect(reportedNames(trackEvent)).toStrictEqual([
      "play_opened",
      "play_opened",
    ]);
  });

  it("drops the failure of a deal asked for before the grant", async () => {
    let failDeal: (error: Error) => void = jest.fn();
    jest.mocked(dealBotHand).mockReturnValue(
      new Promise<BotHandDeal>((_, reject) => {
        failDeal = reject;
      }),
    );
    const trackEvent = mountFresh("/?play=1");
    await screen.findByRole("button", { name: "Deal" });
    click("Deal");
    grantPlay();
    failDeal(new Error("offline"));
    await screen.findByRole("alert");
    clearAnalyticsChoice();

    expect(reportedNames(trackEvent)).toStrictEqual([]);
  });

  it("reports no opening for a screen that loads out of sight", () => {
    const reportEvent = jest.fn();
    render(
      <PlayBotHand
        isHidden
        onOpenTrainer={() => null}
        reportEvent={(...event) => reportEvent(event)}
      />,
    );

    expect(reportEvent).not.toHaveBeenCalled();
  });

  it("leaves a deal's table failure to the play events", async () => {
    let settled: unknown = "not loaded";
    render(
      <PlayBotHand
        deal={() => {
          settled = watchArtifactLoad("tables")(true);
          return Promise.reject(new Error("offline"));
        }}
        onOpenTrainer={() => null}
      />,
    );
    click("Deal");
    await screen.findByRole("alert");

    expect(settled).toBeNull();
  });
});
