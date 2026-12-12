/* jscpd:ignore-start */
import {
  DECISION_QUALITY_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storePolicyUpdateChoice,
} from "../ui/analyticsConsent";
import {
  SIX_HEARTS_HAND,
  clickTrainerButton,
  lastDiscardScorePayload,
  renderCurrentTrainerWithTelemetry,
  setAnalysisTables,
  withHeldCribTable,
  withPlayFlag,
  writeInSameOriginFrame,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
/* jscpd:ignore-end */

// Stand in for the batch release while exercising the real consent stores and sender.
jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);

const startWithDecisionQuality = () => {
  localStorage.setItem(analyticsConsentKey, "true");
  localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");
  localStorage.setItem(acceptedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
};

const answerUpdate = (accepted: boolean) => () => {
  startWithDecisionQuality();
  storePolicyUpdateChoice(accepted);
};

const acceptFullPolicy = () => storeAnalyticsChoice(true);

const prepareTelemetry = (answer: () => unknown) => {
  clearAnalyticsChoice();
  answer();
  setAnalysisTables();
  window.dataLayer = [];
};

const renderScoredHand = (sort: string, complete = true) => {
  const query = `?hand=${SIX_HEARTS_HAND}&role=dealer&sort=${sort}${complete ? "&discard=AH,2H" : ""}`;
  window.history.replaceState(null, "", query);
  return renderCurrentTrainerWithTelemetry();
};

const lastScore = () =>
  lastDiscardScorePayload() as { readonly sort_order?: string } | undefined;

const sortFields = (score: ReturnType<typeof lastScore>) =>
  Object.fromEntries(
    Object.entries(score ?? {}).filter(([key]) => key === "sort_order"),
  );

const completeDiscard = (view: ReturnType<typeof renderScoredHand>) => {
  view
    .getAllByRole("checkbox")
    .slice(0, 2)
    .forEach((checkbox) => {
      fireEvent.click(checkbox);
    });
};

const showDealOrder = () => {
  fireEvent.click(screen.getByRole("radio", { name: "DealOrder" }));
};

const acceptAddition = (): void => {
  clickTrainerButton(/^Accept$/u);
};

const scoreAfterTableLoads = async () => {
  await screen.findByRole("table", {}, { timeout: 8000 });
  return lastScore();
};

const withdrawInSameOriginFrame = (
  key = analyticsConsentKey,
  value = "false",
) => writeInSameOriginFrame(key, value);

const keepOnlyDecisionQuality = () =>
  withdrawInSameOriginFrame(
    acceptedMeasurementsKey,
    DECISION_QUALITY_MEASUREMENT,
  );

describe("sort order at the planned policy version", () => {
  it.each([
    { entry: null, order: "deal-order" },
    {
      entry: {
        completionSortOrder: "ascending",
        discardSortOrderConsented: true,
        handScope: { generatedFromSeed: false, handId: "prior-hand" },
      },
      order: "ascending",
    },
  ])(
    "leaves $order discard metadata alone during play",
    async ({ entry, order }) => {
      prepareTelemetry(acceptFullPolicy);
      const search = `?play=1&hand=${SIX_HEARTS_HAND}&role=dealer&sort=deal-order&discard=AH,2H`;
      const score = await withPlayFlag(async () => {
        window.history.replaceState(entry, "", search);
        renderCurrentTrainerWithTelemetry();
        await screen.findByRole("region", { name: "Play a hand" });

        expect(lastScore()).toBeUndefined();
        expect(window.history.state).toStrictEqual(entry);

        clickTrainerButton("Back to trainer");
        return scoreAfterTableLoads();
      }, search);

      expect(score).toHaveProperty("sort_order", order);
    },
  );

  it.each([
    { answer: answerUpdate(true), order: "deal-order" },
    { answer: acceptFullPolicy, order: "ascending" },
    { answer: acceptFullPolicy, order: "descending" },
  ])(
    "sends a deep-linked $order after the measurement is granted",
    ({ answer, order }) => {
      prepareTelemetry(answer);
      renderScoredHand(order);

      expect(lastScore()).toStrictEqual({
        analysis_index: 1,
        crib_role: "Dealer",
        deal_nonce: expect.any(String),
        expected_points_loss: expect.any(Number),
        generated_from_seed: false,
        hand_start_source: "deeplink",
        is_first_analysis: false,
        is_optimal: expect.any(Boolean),
        schema_version: 1,
        sort_order: order,
        source: "deeplink",
      });
    },
  );

  it("keeps decision quality when the sort addition is declined", () => {
    prepareTelemetry(answerUpdate(false));
    renderScoredHand("ascending");

    expect(lastScore()).toHaveProperty("schema_version", 1);
    expect(lastScore()).not.toHaveProperty("sort_order");
  });

  const scoreAfterInteraction = (
    changeWhileLoading: () => Promise<void> | void,
    { order = "ascending", startComplete = false } = {},
  ) =>
    withHeldCribTable(() => {
      const view = renderScoredHand(order, startComplete);
      if (!startComplete) {
        completeDiscard(view);
      }
      return changeWhileLoading();
    }, scoreAfterTableLoads);

  it("sends the completed order after a re-sort before scoring", async () => {
    prepareTelemetry(acceptFullPolicy);
    const score = await scoreAfterInteraction(showDealOrder);

    expect(score).toHaveProperty("sort_order", "ascending");
  });

  it.each([
    { source: "interactive", startComplete: false },
    { source: "deeplink", startComplete: true },
  ])(
    "cannot add sort order after a grant between $source decision and scoring",
    async ({ source, startComplete }) => {
      prepareTelemetry(startWithDecisionQuality);
      const score = await scoreAfterInteraction(
        () => {
          expect(lastScore()).toBeUndefined();

          acceptAddition();
        },
        { startComplete },
      );

      expect(localStorage.getItem(acceptedMeasurementsKey)).toContain(
        DISCARD_SORT_ORDER_MEASUREMENT,
      );
      expect(score).toMatchObject({ schema_version: 1, source });
      expect(score).not.toHaveProperty("sort_order");
    },
  );

  it("withholds sort order after withdrawal in another same-origin context", async () => {
    prepareTelemetry(acceptFullPolicy);
    const score = await scoreAfterInteraction(withdrawInSameOriginFrame);

    expect(score?.sort_order).toBeUndefined();
  });

  const completeDuringWithdrawal = (
    withdraw: () => Promise<void>,
    afterwards: () => unknown,
  ) =>
    withHeldCribTable(async () => {
      const view = renderScoredHand("ascending", false);
      await withdraw();
      completeDiscard(view);
      afterwards();
    }, scoreAfterTableLoads);

  it.each([
    {
      name: "after another same-origin context withdraws only that measurement",
      reach: () => scoreAfterInteraction(() => keepOnlyDecisionQuality()),
    },
    {
      name: "for a discard completed during its withdrawal, even after a new grant",
      reach: () =>
        completeDuringWithdrawal(keepOnlyDecisionQuality, acceptFullPolicy),
    },
  ])("withholds sort order $name", async ({ reach }) => {
    prepareTelemetry(acceptFullPolicy);
    const score = await reach();

    expect(localStorage.getItem(analyticsConsentKey)).toBe("true");
    expect(score).toHaveProperty("schema_version", 1);
    expect(sortFields(score)).toStrictEqual({});
  });

  it.each([
    {
      name: "completed during a withdrawal, even after a new grant",
      reach: () =>
        completeDuringWithdrawal(
          () => withdrawInSameOriginFrame(),
          acceptFullPolicy,
        ),
    },
    {
      name: "completed while only decision quality was withdrawn",
      reach: () =>
        completeDuringWithdrawal(
          () =>
            withdrawInSameOriginFrame(
              acceptedMeasurementsKey,
              DISCARD_SORT_ORDER_MEASUREMENT,
            ),
          acceptFullPolicy,
        ),
    },
    {
      name: "when consent is withdrawn before its score",
      reach: () => scoreAfterInteraction(() => withdrawInSameOriginFrame()),
    },
  ])("sends no score for a discard $name", async ({ reach }) => {
    prepareTelemetry(acceptFullPolicy);

    await expect(reach()).resolves.toBeUndefined();
  });

  it.each([
    {
      afterDeal: acceptAddition,
      answer: startWithDecisionQuality,
      beforeDeal: showDealOrder,
      order: "ascending",
      sort: {},
    },
    {
      afterDeal: () => null,
      answer: acceptFullPolicy,
      beforeDeal: showDealOrder,
      order: "ascending",
      sort: { sort_order: "ascending" },
    },
    {
      afterDeal: () => null,
      answer: acceptFullPolicy,
      beforeDeal: () => null,
      order: "deal-order",
      sort: { sort_order: "deal-order" },
    },
  ])(
    "preserves the restored decision's sort consent (fields $sort)",
    async ({ afterDeal, answer, beforeDeal, order, sort }) => {
      prepareTelemetry(answer);
      const result = await scoreAfterInteraction(
        async () => {
          beforeDeal();

          expect(window.history.state).toMatchObject({
            completionSortOrder: order,
            discardSortOrderConsented: "sort_order" in sort,
          });

          clickTrainerButton(/^Deal$/u);
          afterDeal();

          window.history.back();
          await waitFor(() => {
            expect(
              screen.getByRole("radio", { checked: true, name: "DealOrder" }),
            ).toBeTruthy();
            expect(window.location.search).toContain("discard=");
          });
        },
        { order },
      );

      expect(result).toHaveProperty("source", "history");
      expect(sortFields(result)).toStrictEqual(sort);
    },
  );

  it.each([
    { answer: startWithDecisionQuality, beforeRedo: acceptAddition, sort: {} },
    {
      answer: acceptFullPolicy,
      beforeRedo: (): null => null,
      sort: { sort_order: "deal-order" },
    },
  ])(
    "keeps the interactive exposure's sort attribution after Back (fields $sort)",
    async ({ answer, beforeRedo, sort }) => {
      const returnToFirstCompletion = async () => {
        const selected = screen.getAllByRole("checkbox")[1]!;
        fireEvent.click(selected);
        showDealOrder();
        beforeRedo();
        fireEvent.click(selected);
        window.history.back();

        await screen.findByRole("radio", { checked: true, name: "Ascending" });
      };
      prepareTelemetry(answer);
      const result = await scoreAfterInteraction(returnToFirstCompletion);

      expect(sortFields(result)).toStrictEqual(sort);
      expect(result).toMatchObject({
        analysis_index: 2,
        is_first_analysis: true,
        source: "interactive",
      });
    },
  );

  it.each([
    {
      history: "a completion written before sort capture",
      prepareEntry: () => {
        prepareTelemetry(acceptFullPolicy);
        const query = `?hand=${SIX_HEARTS_HAND}&role=dealer&sort=deal-order&discard=AH,2H`;
        window.history.replaceState(
          { handScope: { generatedFromSeed: false, handId: "older-hand" } },
          "",
          query,
        );
      },
    },
    {
      history: "a completion from before the grant",
      prepareEntry: () => {
        prepareTelemetry(startWithDecisionQuality);
        const view = renderScoredHand("ascending", false);
        completeDiscard(view);
        acceptAddition();
        view.unmount();
      },
    },
  ])("withholds sort order when reloading $history", ({ prepareEntry }) => {
    prepareEntry();
    window.dataLayer = [];
    renderCurrentTrainerWithTelemetry();

    expect(lastScore()).toHaveProperty("source", "deeplink");
    expect(lastScore()).not.toHaveProperty("sort_order");
  });

  it("preserves a consented completion's order across reloads after a re-sort", async () => {
    prepareTelemetry(acceptFullPolicy);
    const score = await withHeldCribTable(() => {
      const view = renderScoredHand("ascending", false);
      completeDiscard(view);
      showDealOrder();

      expect(window.history.state).toMatchObject({
        completionSortOrder: "ascending",
        discardSortOrderConsented: true,
      });

      view.unmount();
      renderCurrentTrainerWithTelemetry().unmount();
      renderCurrentTrainerWithTelemetry();
    }, scoreAfterTableLoads);

    expect(score).toHaveProperty("sort_order", "ascending");
  });
});
