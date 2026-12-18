/* jscpd:ignore-start */
import {
  ANALYSIS_SORT_MEASUREMENT,
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
} from "../ui/analyticsConsent";
import type { AnalysisSource, CardToggleEventName } from "../ui/trackEvent";
import {
  SIX_HEARTS_HAND,
  SIX_SPADES_HAND,
  eventPayloads,
  lastEventParams,
  mathRandom,
  renderCurrentTrainerWithTelemetry,
  renderTrainerWithGenerator,
  renderTrainerWithInitialProps,
  setAnalysisTables,
  startTelemetryCapture,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react";
import { formatOwnHand, ownHandKey } from "../ui/ownHandKey";
import { CARDS_PER_DEALT_HAND } from "../game/facts";
import { CribRole } from "../game/expectedCribPoints";
import { parseHand } from "../game/Card";
import { toHandKey } from "../ui/handKey";
/* jscpd:ignore-end */

const setupInitialPropsTrainer = (
  props: Omit<
    Parameters<typeof renderTrainerWithInitialProps>[0],
    "trackEvent"
  >,
) => {
  const trackEvent = startTelemetryCapture(true);
  setAnalysisTables();
  renderTrainerWithInitialProps({ ...props, trackEvent });
  return trackEvent;
};

const setupTelemetryTrainer = (consent: boolean | null) => {
  const trackEvent = startTelemetryCapture(consent);
  const renderResult = renderTrainerWithGenerator(mathRandom, trackEvent);
  const clickCheckbox = (index: number) => {
    fireEvent.click(renderResult.getAllByRole("checkbox")[index]!);
  };
  return { clickCheckbox, trackEvent };
};

const expectLastAnalysisShown = (
  trackEvent: ReturnType<typeof startTelemetryCapture>,
  {
    analysisIndex = 1,
    generatedFromSeed = false,
    isFirstAnalysis,
    source,
  }: {
    readonly analysisIndex?: number;
    readonly generatedFromSeed?: boolean;
    readonly isFirstAnalysis: boolean;
    readonly source: AnalysisSource;
  },
) => {
  expect(lastEventParams(trackEvent, "analysis_shown")).toStrictEqual({
    analysisIndex,
    dealNonce: expect.any(String),
    generatedFromSeed,
    isFirstAnalysis,
    source,
  });
};

const expectSecondAnalysisInformed = (
  trackEvent: ReturnType<typeof startTelemetryCapture>,
) => {
  expectLastAnalysisShown(trackEvent, {
    analysisIndex: 2,
    isFirstAnalysis: false,
    source: "interactive",
  });
};

interface CardToggleCase {
  readonly clicks: readonly number[];
  readonly consent: boolean | null;
  readonly discardCount: number;
  readonly eventName: CardToggleEventName;
}

interface AnalysisSequenceCase {
  readonly afterConsent: readonly number[];
  readonly beforeConsent: readonly number[];
  readonly consent: boolean | null;
  readonly consentAction: () => void;
  readonly name: string;
}

const CARD_TOGGLE_CASES: readonly CardToggleCase[] = [
  { clicks: [0], consent: true, discardCount: 1, eventName: "card_selected" },
  {
    clicks: [0, 0],
    consent: null,
    discardCount: 0,
    eventName: "card_unselected",
  },
];

const acceptAnalyticsConsent = () => {
  fireEvent.click(screen.getByRole("button", { name: "Accept" }));
};

const keepStoredConsent = () => null;

const RAPID_ANALYSIS_CASES: readonly AnalysisSequenceCase[] = [
  {
    afterConsent: [1, 2],
    beforeConsent: [0, 1],
    consent: null,
    consentAction: acceptAnalyticsConsent,
    name: "does not reclassify a pre-consent analysis after consent",
  },
  {
    afterConsent: [0, 1, 2, 2],
    beforeConsent: [],
    consent: true,
    consentAction: keepStoredConsent,
    name: "records the first answer exposure before a rapid mind change",
  },
];

describe("trainer telemetry wiring", () => {
  it.each(CARD_TOGGLE_CASES)(
    "forwards $eventName to trackEvent with the stored $consent consent",
    ({ clicks, consent, discardCount, eventName }) => {
      const { clickCheckbox, trackEvent } = setupTelemetryTrainer(consent);
      clicks.forEach((index) => {
        clickCheckbox(index);
      });

      expect(trackEvent.mock.calls.at(-1)).toStrictEqual([
        expect.objectContaining({ consented: consent }),
        eventName,
        { dealNonce: expect.any(String), discardCount },
      ]);
    },
  );

  it("emits deal_clicked when the Deal button is clicked", () => {
    const { trackEvent } = setupTelemetryTrainer(false);
    fireEvent.click(screen.getByRole("button", { name: "Deal" }));

    expect(trackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ consented: false }),
      "deal_clicked",
      {
        dealNonce: expect.any(String),
      },
    );
  });

  it("scores a completed discard once its ranked answers are on screen", () => {
    const { clickCheckbox, trackEvent } = setupTelemetryTrainer(true);
    clickCheckbox(0);
    clickCheckbox(1);

    expect(lastEventParams(trackEvent, "discard_scored")).toStrictEqual({
      analysisIndex: 1,
      cribRole: expect.any(String),
      dealNonce: expect.any(String),
      decisionActiveMs: expect.any(Number),
      expectedPointsLoss: expect.any(Number),
      generatedFromSeed: false,
      handStartSource: "initial",
      isFirstAnalysis: true,
      isOptimal: expect.any(Boolean),
      oppositeRoleExpectedPointsLoss: expect.any(Number),
      schemaVersion: 2,
      sortOrder: expect.any(String),
      source: "interactive",
    });
  });

  it.each(RAPID_ANALYSIS_CASES)(
    "$name",
    ({ afterConsent, beforeConsent, consent, consentAction }) => {
      const { clickCheckbox, trackEvent } = setupTelemetryTrainer(consent);
      beforeConsent.forEach(clickCheckbox);
      consentAction();
      afterConsent.forEach(clickCheckbox);

      expectSecondAnalysisInformed(trackEvent);
    },
  );

  const restoredSearch = `?hand=${SIX_HEARTS_HAND}&discard=AH,2H`;

  const hydrateFromHistory = (entryState: unknown) => {
    window.history.replaceState(entryState, "", restoredSearch);
    fireEvent.popState(window);
  };

  const legacyEntry = {
    handScope: { generatedFromSeed: false, handId: "older-hand" },
  };

  const restoreLegacyHistory = (entry: typeof legacyEntry | null) => {
    renderCurrentTrainerWithTelemetry();
    window.dataLayer = [];
    hydrateFromHistory(entry);
  };

  const reloadLegacyHand = () => {
    window.history.replaceState(legacyEntry, "", restoredSearch);
    window.dataLayer = [];
    renderCurrentTrainerWithTelemetry().unmount();
    renderCurrentTrainerWithTelemetry();
  };

  it.each([
    { path: "reload", restore: reloadLegacyHand },
    { path: "history", restore: () => restoreLegacyHistory(legacyEntry) },
    {
      path: "history without a scope",
      restore: () => restoreLegacyHistory(null),
    },
  ])(
    "keeps a legacy hand silent without training consent after $path",
    async ({ restore }) => {
      startTelemetryCapture(true);
      localStorage.setItem(
        acceptedMeasurementsKey,
        [DECISION_QUALITY_MEASUREMENT, ANALYSIS_SORT_MEASUREMENT].join(","),
      );
      setAnalysisTables();
      restore();
      await screen.findByRole("table", {}, { timeout: 8000 });
      fireEvent.click(screen.getByRole("button", { name: /^Net:/u }));
      const selected = screen.getAllByRole("checkbox")[0]!;
      fireEvent.click(selected);
      fireEvent.click(selected);

      const handEvents = [
        "hand_started",
        "analysis_shown",
        "discard_scored",
        "analysis_sorted",
        "analysis_unshown",
        "card_selected",
        "card_unselected",
      ].filter((name) => eventPayloads(name).length > 0);

      expect(handEvents).toStrictEqual([]);
      expect(window.history.state).not.toHaveProperty("handScope.isDrill");
    },
  );

  it("stamps the current hand's provenance onto its history entry", () => {
    setupInitialPropsTrainer({ isSeededSession: true });

    expect(window.history.state).toStrictEqual({
      completionSortOrder: null,
      decisionActiveMs: null,
      decisionTimeConsented: false,
      discardSortOrderConsented: false,
      handScope: {
        generatedFromSeed: true,
        handId: expect.any(String),
        isDrill: false,
      },
      trainingConsented: false,
    });
  });

  // A restored entry outranks the session default, which is the only way to tell a seeded deal from a later hand-entry of the same cards.
  it("reports a restored entry with the provenance that entry recorded", () => {
    const { trackEvent } = setupTelemetryTrainer(true);
    localStorage.setItem(acceptedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
    hydrateFromHistory({
      handScope: {
        generatedFromSeed: true,
        handId: "another-hand",
        isDrill: false,
      },
    });

    expectLastAnalysisShown(trackEvent, {
      generatedFromSeed: true,
      isFirstAnalysis: false,
      source: "history",
    });
  });

  // Back and Forward between two complete discards keep the analysis mounted, so the restored hand's results were on screen the whole time.
  it("consumes first instinct for a hand restored with its analysis on screen", () => {
    const { clickCheckbox, trackEvent } = setupTelemetryTrainer(true);
    hydrateFromHistory(null);
    window.history.replaceState(
      null,
      "",
      `?hand=${SIX_SPADES_HAND}&discard=AS,2S`,
    );
    fireEvent.popState(window);
    clickCheckbox(2);
    clickCheckbox(2);

    expectSecondAnalysisInformed(trackEvent);
  });

  it("reports a popstate hydration with a history source", () => {
    const { trackEvent } = setupTelemetryTrainer(true);
    hydrateFromHistory(null);

    expectLastAnalysisShown(trackEvent, {
      isFirstAnalysis: false,
      source: "history",
    });
  });

  it.each([
    {
      description: "reports a deep-linked discard with a deeplink source",
      prepare: () => {
        // No setup needed.
      },
    },
    {
      description:
        "does not report an own hand reloaded with a complete discard as interactive first instinct",
      prepare: () => {
        localStorage.setItem(
          ownHandKey,
          formatOwnHand(
            "own-hand-id",
            toHandKey(parseHand(SIX_HEARTS_HAND), CribRole.Dealer),
          ),
        );
      },
    },
  ])("$description", ({ prepare }) => {
    prepare();
    const trackEvent = setupInitialPropsTrainer({
      initialCards: parseHand(SIX_HEARTS_HAND),
      initialCribRole: CribRole.Dealer,
      initialDiscards: parseHand("AH,2H"),
    });

    expectLastAnalysisShown(trackEvent, {
      isFirstAnalysis: false,
      source: "deeplink",
    });
  });

  it("marks the initial hand of a seeded session as seed-derived", () => {
    const trackEvent = setupInitialPropsTrainer({ isSeededSession: true });

    expect(trackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ consented: true }),
      "hand_started",
      {
        dealNonce: expect.any(String),
        generatedFromSeed: true,
        isInstalled: false,
        source: "initial",
      },
    );
  });

  // Spending the injected generator on an identifier would change which hands a seeded link deals.
  it("leaves the injected generator to the deal and the crib role", () => {
    const trackEvent = startTelemetryCapture(true);
    const generateRandomNumber = jest.fn(mathRandom);
    renderTrainerWithGenerator(generateRandomNumber, trackEvent);

    expect(generateRandomNumber).toHaveBeenCalledTimes(
      CARDS_PER_DEALT_HAND + 1,
    );
  });
});
