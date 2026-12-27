import "@testing-library/jest-dom/jest-globals";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { TrackEvent } from "../ui/trackEvent";
import { TrainerEntry } from "./TrainerEntry";
import { hasPlayFlag } from "../ui/urlAnalysisState";
import { storeAnalyticsChoice } from "../ui/analyticsConsent";

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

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
});
