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
  renderTrainerWithInitialProps,
  setAnalysisTables,
  withHeldCribTable,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { getInitialProps } from "../ui/getInitialProps";
import { trackEvent } from "../ui/trackEvent";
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
  return renderTrainerWithInitialProps({
    ...getInitialProps(query),
    trackEvent,
  });
};

const lastScore = () => {
  const last = window.dataLayer
    ?.map((entry) => Array.from(entry as ArrayLike<unknown>))
    .findLast(([, name]) => name === "discard_scored");
  const [, , score] = last ?? [];
  return score as { readonly sort_order?: string } | undefined;
};

const orderInScore = (score: ReturnType<typeof lastScore>) =>
  score?.sort_order ?? null;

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

const acceptAddition = () => {
  clickTrainerButton(/^Accept$/u);
};

describe("sort order at the planned policy version", () => {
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
  ) =>
    withHeldCribTable(
      () => {
        completeDiscard(renderScoredHand("ascending", false));
        return changeWhileLoading();
      },
      async () => {
        await screen.findByRole("table", {}, { timeout: 8000 });
        return lastScore();
      },
    );

  it("sends the completed order after a re-sort before scoring", async () => {
    prepareTelemetry(acceptFullPolicy);
    const score = await scoreAfterInteraction(showDealOrder);

    expect(score).toHaveProperty("sort_order", "ascending");
  });

  it("cannot add sort order after a grant between decision and scoring", async () => {
    prepareTelemetry(startWithDecisionQuality);
    const score = await scoreAfterInteraction(() => {
      expect(lastScore()).toBeUndefined();

      acceptAddition();
    });

    expect(localStorage.getItem(acceptedMeasurementsKey)).toContain(
      DISCARD_SORT_ORDER_MEASUREMENT,
    );
    expect(score).toHaveProperty("schema_version", 1);
    expect(score).not.toHaveProperty("sort_order");
  });

  it.each([
    {
      afterDeal: acceptAddition,
      answer: startWithDecisionQuality,
      order: null,
    },
    { afterDeal: () => null, answer: acceptFullPolicy, order: "ascending" },
  ])(
    "preserves the restored decision's sort consent (order $order)",
    async ({ afterDeal, answer, order }) => {
      prepareTelemetry(answer);
      const result = await scoreAfterInteraction(async () => {
        showDealOrder();
        clickTrainerButton(/^Deal$/u);
        afterDeal();

        window.history.back();
        await waitFor(() => {
          expect(
            screen.getByRole("radio", { checked: true, name: "DealOrder" }),
          ).toBeTruthy();
          expect(window.location.search).toContain("discard=");
        });
      });

      expect(result).toHaveProperty("source", "history");
      expect(orderInScore(result)).toBe(order);
      expect(Object.hasOwn(result as object, "sort_order")).toBe(
        order !== null,
      );
    },
  );

  it("withholds an earlier completion's order when Back keeps the same exposure", async () => {
    prepareTelemetry(startWithDecisionQuality);
    const result = await scoreAfterInteraction(async () => {
      const selected = screen.getAllByRole("checkbox")[1]!;
      fireEvent.click(selected);
      showDealOrder();
      acceptAddition();
      fireEvent.click(selected);
      window.history.back();

      await screen.findByRole("radio", { checked: true, name: "Ascending" });
    });

    expect(result).toHaveProperty("analysis_index", 2);
    expect(result).toHaveProperty("source", "interactive");
    expect(result).not.toHaveProperty("sort_order");
  });

  it("cannot attach sort order to a pre-grant completion after a reload", () => {
    prepareTelemetry(startWithDecisionQuality);
    const view = renderScoredHand("ascending", false);
    completeDiscard(view);
    acceptAddition();
    view.unmount();
    window.dataLayer = [];

    renderTrainerWithInitialProps({
      ...getInitialProps(window.location.search),
      trackEvent,
    });

    expect(lastScore()).toHaveProperty("source", "deeplink");
    expect(lastScore()).not.toHaveProperty("sort_order");
  });
});
