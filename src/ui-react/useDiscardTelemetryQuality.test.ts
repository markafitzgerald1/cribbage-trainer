/* jscpd:ignore-start */
import {
  OTHER_HAND,
  type Scene,
  completeDiscard,
  entryForCurrentHand,
  expectTelemetryScene,
  navigateHistory,
  renderAnalysisOnScreen,
  replaceHandWith,
  scoredEvents,
  scoredParams,
  storeConsent,
  toggleTo,
} from "./useDiscardTelemetry.test.common";
import { describe, expect, it, jest } from "@jest/globals";
/* jscpd:ignore-end */

const returnToCompletionWithoutQuality = (scene: Scene) => {
  navigateHistory(
    scene,
    ["AH,2H,3H,4H,5H,6H", "AH,2H", false],
    entryForCurrentHand(scene),
  );
};

const scoredConsents = (scene: Scene) =>
  scene.trackEvent.mock.calls
    .filter(([, eventName]) => eventName === "discard_scored")
    .map(([choice]) => choice.consented);

const scoreFirstDiscard = (scene: Scene) => {
  completeDiscard(scene, "AH,2H");
  renderAnalysisOnScreen(scene);
};

const lastScore = (scene: Scene) => scoredEvents(scene).at(-1);

const FIRST_INTERACTIVE_SCORE = scoredParams(1, true, "interactive");

const UNANSWERED_UPDATE = { consented: true, decisionQualityConsented: false };

describe("useDiscardTelemetry decision quality", () => {
  it("scores the discard the exposure that revealed it belongs to", () => {
    expectTelemetryScene({}, (scene) => {
      scoreFirstDiscard(scene);

      expect(scoredEvents(scene)).toStrictEqual([FIRST_INTERACTIVE_SCORE]);
      expect(scoredConsents(scene)).toStrictEqual([true]);
    });
  });

  // An exposure the user saw more than once is still one decision.
  it("scores an exposure once however often its results render", () => {
    expectTelemetryScene({}, (scene) => {
      scoreFirstDiscard(scene);
      renderAnalysisOnScreen(scene);

      expect(scoredEvents(scene)).toHaveLength(1);
    });
  });

  // The answers were on screen before this discard existed, which is what informed it.
  it("scores a later discard of the same hand as informed", () => {
    expectTelemetryScene({}, (scene) => {
      scoreFirstDiscard(scene);
      toggleTo(scene, "AH,3H");
      renderAnalysisOnScreen(scene);

      expect(lastScore(scene)).toStrictEqual(
        scoredParams(2, false, "interactive"),
      );
    });
  });

  // On a first render the results reach the screen before the effect that reports the exposure, so the score waits for the exposure it belongs to.
  it("holds a score reported before its exposure exists", () => {
    expectTelemetryScene({}, (scene) => {
      renderAnalysisOnScreen(scene);
      completeDiscard(scene, "AH,2H");

      expect(scoredEvents(scene)).toStrictEqual([
        scoredParams(1, false, "interactive"),
      ]);
    });
  });

  it("sends no score for an analysis of an incomplete discard", () => {
    expectTelemetryScene({}, (scene) => {
      toggleTo(scene, "AH");
      renderAnalysisOnScreen(scene, null);

      expect(scoredEvents(scene)).toHaveLength(0);
    });
  });

  // Analytics consent given under an earlier policy keeps its own events flowing while the collection that policy never described stays off the wire.
  it.each([
    { beforeScoring: jest.fn(), name: "is unanswered" },
    // Another tab can grant what this document has not been told about yet.
    {
      beforeScoring: () => storeConsent(true),
      name: "was accepted only in another tab",
    },
  ])(
    "withholds the score while the policy update $name",
    ({ beforeScoring }) => {
      expectTelemetryScene(UNANSWERED_UPDATE, (scene) => {
        beforeScoring();
        scoreFirstDiscard(scene);

        expect(scoredConsents(scene)).toStrictEqual([false]);
        expect(
          scene.trackEvent.mock.calls.map(([choice]) => choice.consented),
        ).toContain(true);
      });
    },
  );

  /*
   * A typed-in hand reaches its first discard looking exactly like a dealt
   * one — unaided, unseeded, interactive — so without the hand's own
   * provenance the row would join population statistics that the filtering
   * contract keeps it out of.
   */
  it("scores a typed-in hand as the practice data it is", () => {
    expectTelemetryScene({}, (scene) => {
      replaceHandWith(scene, OTHER_HAND, "manual");
      toggleTo(scene, "AH,2H");
      renderAnalysisOnScreen(scene);

      expect(lastScore(scene)).toStrictEqual({
        ...FIRST_INTERACTIVE_SCORE,
        handStartSource: "manual",
      });
    });
  });

  // The exposure and its score are one decision, so a history move onto the discard already shown must not make them disagree about where it came from.
  it("scores an exposure with the source it was opened under", () => {
    expectTelemetryScene({}, (scene) => {
      completeDiscard(scene, "AH,2H");
      navigateHistory(
        scene,
        ["AH,2H,3H,4H,5H,6H", "AH,2H"],
        entryForCurrentHand(scene),
      );
      renderAnalysisOnScreen(scene);

      expect(lastScore(scene)).toStrictEqual(FIRST_INTERACTIVE_SCORE);
    });
  });

  /*
   * The stamp on the exposure is a floor and the answer standing when the
   * score arrives is a ceiling, so a score needs both: consent is not
   * retroactive, and a withdrawal takes effect before the reload that
   * unloads the Google runtime has committed.
   */
  it.each([
    {
      atChoice: null,
      beforeScore: jest.fn(),
      name: "granted only after the discard was chosen",
      whenScored: true,
    },
    {
      atChoice: true,
      beforeScore: jest.fn(),
      name: "withdrawn before the score arrived",
      whenScored: false,
    },
    {
      atChoice: true,
      beforeScore: returnToCompletionWithoutQuality,
      name: "that Back's restored completion never had",
      whenScored: true,
    },
  ])(
    "withholds a score for consent $name",
    ({ atChoice, beforeScore, whenScored }) => {
      expectTelemetryScene({ consented: atChoice }, (scene) => {
        completeDiscard(scene, "AH,2H");
        scene.rerenderConsent(whenScored);
        beforeScore(scene);
        renderAnalysisOnScreen(scene);

        expect(scoredConsents(scene)).toStrictEqual([false]);
      });
    },
  );

  it("scores a hand the seed generated as seed-derived practice data", () => {
    expectTelemetryScene({ isSeededSession: true }, (scene) => {
      scoreFirstDiscard(scene);

      expect(lastScore(scene)).toStrictEqual({
        ...FIRST_INTERACTIVE_SCORE,
        generatedFromSeed: true,
      });
    });
  });
});
