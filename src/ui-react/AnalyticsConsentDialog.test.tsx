import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import { AnalyticsConsentDialog } from "./AnalyticsConsentDialog";

const FADE_DELAY_MS = 5000;
const FADE_TRANSITION_MS = 800;
const ANALYTICS_CONSENT = "Analytics Consent";
const privacyPolicyLinkText = "Privacy Policy";
const analyticsSettingsLinkText = "Analytics Settings";
const distinctPrivacyPolicyText = "Analytics is optional";
const ENTER_KEY_CODE = "Enter";
const additionsDisclosure =
  /(?:feature use|features you use).*need discard-quality permission\. Practice success or failure does not/u;

const firstVisitDisclosure =
  /points each discard costs you \(also in the other role\).*practice results joined by a random ID.*(?:feature use|features you use).*Why: to help you discard and play better, see what gets used, and fix load errors\. Your cards are never sent/u;

const createMockOnChange = () => jest.fn();

const getParagraph = (opening: string) =>
  screen.getByText(opening, { exact: false });

const createDialog = (
  consent: boolean | null,
  onChange: ReturnType<typeof createMockOnChange>,
  update?: ReturnType<typeof createMockOnChange>,
) => (
  <AnalyticsConsentDialog
    consent={consent}
    isPolicyUpdate={Boolean(update)}
    onAllowAdditions={null}
    onAllowDecisionQuality={jest.fn()}
    onChange={onChange}
    onPolicyUpdateChoice={update ?? jest.fn()}
  />
);

const renderDialogElement = (
  consent: boolean | null,
  onChange: ReturnType<typeof createMockOnChange>,
) => render(createDialog(consent, onChange));

const renderDialog = (consent: boolean | null = null) => {
  const onChange = createMockOnChange();
  const { getByText, queryByText, container } = renderDialogElement(
    consent,
    onChange,
  );
  return { container, getByText, onChange, queryByText };
};

const renderAndClickPrivacyLink = () => {
  const { getByText, queryByText } = renderDialog();
  fireEvent.click(getByText(privacyPolicyLinkText));
  return { getByText, queryByText };
};

const setupFadeTest = (initialConsent: boolean | null = null) => {
  const onChange = createMockOnChange();
  jest.useFakeTimers();
  const rendered = renderDialogElement(initialConsent, onChange);
  const advancePastFade = () => {
    act(() => {
      jest.advanceTimersByTime(FADE_DELAY_MS + FADE_TRANSITION_MS);
    });
    jest.useRealTimers();
  };
  const advanceToFadeStart = () => {
    act(() => {
      jest.advanceTimersByTime(FADE_DELAY_MS);
    });
  };
  const rerenderWithConsent = (newConsent: boolean) => {
    rendered.rerender(createDialog(newConsent, onChange));
  };
  return {
    advancePastFade,
    advanceToFadeStart,
    onChange,
    rendered,
    rerenderWithConsent,
  };
};

describe("analytics consent dialog", () => {
  it("contains the expected title with null consent", () => {
    const { getByText } = renderDialog(null);

    expect(getByText(ANALYTICS_CONSENT)).toBeTruthy();
  });

  it("contains the expected title with unspecified consent", () => {
    const { getByText } = renderDialog();

    expect(getByText(ANALYTICS_CONSENT)).toBeTruthy();
  });

  it("contains the accept button with null consent", () =>
    expect(
      render(
        <AnalyticsConsentDialog
          onAllowAdditions={null}
          onAllowDecisionQuality={jest.fn()}
          onChange={jest.fn()}
          onPolicyUpdateChoice={jest.fn()}
        />,
      ).getByText(ANALYTICS_CONSENT),
    ).toBeTruthy());

  it.each<[boolean, string]>([
    [true, "Accept"],
    [false, "Decline"],
  ])(
    "calls the onChange callback with %s when the %s button is clicked",
    (expected, buttonText: string) => {
      const { onChange, getByText } = renderDialog();
      fireEvent.click(getByText(buttonText));

      expect(onChange).toHaveBeenCalledWith(expected);
    },
  );

  it("discloses the added measurements on the first visit", () => {
    renderDialog();

    expect(
      getParagraph("Google Analytics stays off unless you accept"),
    ).toHaveTextContent(firstVisitDisclosure);
  });

  it.each<[boolean | "unexpected"]>([[true], [false], ["unexpected"]])(
    "shows only policy and settings links when consent is already %s on load",
    (consent) => {
      const { getByText, queryByText } = renderDialogElement(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
        consent as any,
        jest.fn(),
      );

      expect(getByText(privacyPolicyLinkText)).toBeTruthy();
      expect(getByText(analyticsSettingsLinkText)).toBeTruthy();
      expect(queryByText("Thank you")).toBeFalsy();
      expect(queryByText("Analytics cookies")).toBeFalsy();
    },
  );

  it("shows the Privacy Policy when the link is clicked", () => {
    const { getByText } = renderDialog();

    fireEvent.click(getByText(privacyPolicyLinkText));

    expect(getByText(distinctPrivacyPolicyText)).toBeTruthy();
  });

  it("does not show the modal when another key is pressed on the Privacy Policy link", () => {
    const { getByText, queryByText } = renderDialog();

    const keyCode = "Space";
    fireEvent.keyDown(getByText(privacyPolicyLinkText), {
      code: keyCode,
      key: keyCode,
    });

    expect(queryByText(distinctPrivacyPolicyText)).toBeFalsy();
  });

  it("hides the modal when the close button is clicked", () => {
    const { getByText, queryByText } = renderAndClickPrivacyLink();

    fireEvent.click(getByText("X"));

    expect(queryByText(distinctPrivacyPolicyText)).toBeFalsy();
  });

  it("hides the modal when the Escape key is pressed", () => {
    const { queryByText } = renderAndClickPrivacyLink();

    const escapeKeyCode = "Escape";
    fireEvent.keyDown(document, { code: escapeKeyCode, key: escapeKeyCode });

    expect(queryByText(distinctPrivacyPolicyText)).toBeFalsy();
  });

  it("does not hide the modal when another key is pressed", () => {
    const { getByText } = renderAndClickPrivacyLink();

    fireEvent.keyDown(document, { code: ENTER_KEY_CODE, key: ENTER_KEY_CODE });

    expect(getByText(distinctPrivacyPolicyText)).toBeTruthy();
  });

  it("hides modal on click outside", () => {
    const { queryByText } = renderAndClickPrivacyLink();

    fireEvent.mouseDown(document);

    expect(queryByText(distinctPrivacyPolicyText)).toBeFalsy();
  });

  it("does not hide modal on click inside", () => {
    const { getByText } = renderAndClickPrivacyLink();

    fireEvent.mouseDown(getByText(distinctPrivacyPolicyText));

    expect(getByText(distinctPrivacyPolicyText)).toBeTruthy();
  });
});

describe("analytics consent dialog fade-out behavior", () => {
  const queryTextWithPartialMatch = (
    rendered: ReturnType<typeof render>,
    text: string,
  ) => rendered.queryByText(text, { exact: false });

  it.each<[boolean, string]>([
    [true, "Thank you!"],
    [false, "Analytics is disabled"],
  ])(
    "shows message then fades to Privacy Policy link when consent changes to %s during session",
    (consent, textToDisappear) => {
      const fadeTest = setupFadeTest(null);

      expect(
        queryTextWithPartialMatch(fadeTest.rendered, textToDisappear),
      ).toBeFalsy();

      fadeTest.rerenderWithConsent(consent);

      expect(
        queryTextWithPartialMatch(fadeTest.rendered, textToDisappear),
      ).toBeTruthy();

      fadeTest.advancePastFade();

      expect(
        queryTextWithPartialMatch(fadeTest.rendered, textToDisappear),
      ).toBeFalsy();

      expect(fadeTest.rendered.getByText("Privacy Policy")).toBeTruthy();
    },
  );

  it("does not fade out when consent is null", () => {
    const nullConsentTest = setupFadeTest(null);

    expect(
      nullConsentTest.rendered.queryByText("Analytics Consent"),
    ).toBeTruthy();

    nullConsentTest.advancePastFade();

    expect(
      nullConsentTest.rendered.queryByText("Analytics Consent"),
    ).toBeTruthy();
  });

  it("uses the fading dialog class during fade transition", () => {
    const fadingTest = setupFadeTest(null);
    fadingTest.rerenderWithConsent(true);
    fadingTest.advanceToFadeStart();
    const dialogElement = fadingTest.rendered.container
      .firstChild as HTMLElement;
    jest.useRealTimers();

    expect(dialogElement.className).toContain("Fading");
  });

  it("uses the minimal dialog class after fading", () => {
    const minimalTest = setupFadeTest(null);
    minimalTest.rerenderWithConsent(true);
    minimalTest.advancePastFade();
    const dialogElement = minimalTest.rendered.container
      .firstChild as HTMLElement;

    expect(dialogElement.className).toContain("Minimal");
  });

  it("allows privacy policy link in faded state to still open modal", () => {
    const modalTest = setupFadeTest(null);
    modalTest.rerenderWithConsent(true);
    modalTest.advancePastFade();
    fireEvent.click(screen.getByText("Privacy Policy"));

    expect(screen.getByText(distinctPrivacyPolicyText)).toBeTruthy();
  });

  it.each([
    {
      action: "Disable analytics",
      currentState: "enabled",
      expectedConsent: false,
      initialConsent: true,
    },
    {
      action: "Allow analytics",
      currentState: "disabled",
      expectedConsent: true,
      initialConsent: false,
    },
  ])(
    "allows stored $currentState analytics to be changed",
    ({ action, currentState, expectedConsent, initialConsent }) => {
      const { getByText, onChange } = renderDialog(initialConsent);

      fireEvent.click(getByText(analyticsSettingsLinkText));

      expect(
        getByText(`Analytics is currently ${currentState}`, { exact: false }),
      ).toBeTruthy();

      fireEvent.click(getByText(action));

      expect(onChange).toHaveBeenCalledWith(expectedConsent);
    },
  );

  it("does not fade while analytics settings are open", () => {
    const settingsTest = setupFadeTest(true);

    fireEvent.click(settingsTest.rendered.getByText(analyticsSettingsLinkText));
    settingsTest.advancePastFade();

    expect(settingsTest.rendered.getByText("Analytics Settings")).toBeTruthy();
  });

  it.each([true, false])(
    "dismisses analytics settings without changing stored consent %s",
    (initialConsent) => {
      const { getByText, onChange, queryByText } = renderDialog(initialConsent);

      fireEvent.click(getByText(analyticsSettingsLinkText));
      fireEvent.click(getByText("Close"));

      expect(
        queryByText("Analytics is currently", { exact: false }),
      ).toBeFalsy();
      expect(getByText(analyticsSettingsLinkText)).toBeTruthy();
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  const decisionQualityOfferText = "Allow decision-quality measurements";

  const renderPolicyUpdate = () => {
    const onChange = createMockOnChange();
    const onPolicyUpdateChoice = jest.fn();
    const rendered = render(createDialog(true, onChange, onPolicyUpdateChoice));
    return { onChange, onPolicyUpdateChoice, rendered };
  };

  // An answered choice normally collapses to the links on load, which would hide a question the user has not answered yet.
  it("keeps a pending policy update visible over an answered consent", () => {
    const { rendered } = renderPolicyUpdate();

    expect(rendered.getByText("Analytics Consent Update")).toBeTruthy();
    expect(
      getParagraph("Declining keeps your earlier choices"),
    ).toHaveTextContent(additionsDisclosure);
    expect(
      getParagraph("Declining keeps your earlier choices"),
    ).toHaveTextContent(
      /points each discard costs you.*card and analysis sorting/u,
    );
    expect(
      getParagraph("Declining keeps your earlier choices"),
    ).toHaveTextContent(
      "Why: to see how well people discard and play and whether they improve, so we can improve the advice where players lose the most points. We may also show you how your results compare with combined results from other players, drawn from enough people that no individual can be picked out. We also see which features people use and which data fails to load.",
    );
  });

  /*
   * Neither answer may travel through onChange: accepting through it would
   * grant every measurement this policy describes rather than the one it
   * asked about, and declining through it would withdraw analytics itself.
   */
  it.each([
    { accepted: true, button: "Accept" },
    { accepted: false, button: "Decline" },
  ])("answers the update with $button alone", ({ accepted, button }) => {
    const { onChange, onPolicyUpdateChoice, rendered } = renderPolicyUpdate();

    fireEvent.click(rendered.getByText(button));

    expect(onPolicyUpdateChoice).toHaveBeenCalledWith(accepted);
    expect(onChange).not.toHaveBeenCalled();
  });

  const renderSettingsWithDecisionQuality = (
    decisionQualityConsented: boolean,
    onAllowAdditions: (() => void) | null = null,
  ) => {
    const onAllowDecisionQuality = jest.fn();
    const onChange = createMockOnChange();
    const rendered = render(
      <AnalyticsConsentDialog
        consent
        decisionQualityConsented={decisionQualityConsented}
        onAllowAdditions={onAllowAdditions}
        onAllowDecisionQuality={onAllowDecisionQuality}
        onChange={onChange}
        onPolicyUpdateChoice={jest.fn()}
      />,
    );
    fireEvent.click(rendered.getByText(analyticsSettingsLinkText));
    return { onAllowDecisionQuality, onChange, rendered };
  };

  // Granting one named measurement must not travel through onChange either, which would grant any other the policy describes.
  it("offers the declined measurement again from analytics settings", () => {
    const { onAllowDecisionQuality, onChange, rendered } =
      renderSettingsWithDecisionQuality(false);

    fireEvent.click(rendered.getByText(decisionQualityOfferText));

    expect(onAllowDecisionQuality).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers nothing more once the measurement is already allowed", () => {
    const { rendered } = renderSettingsWithDecisionQuality(true);

    expect(rendered.queryByText(decisionQualityOfferText)).toBeNull();
  });

  it("discloses the additions in settings when discard quality was declined", () => {
    const { rendered } = renderSettingsWithDecisionQuality(false, jest.fn());

    expect(rendered.getByText("Allow these additions")).toBeTruthy();
    expect(rendered.getByText(additionsDisclosure)).toHaveTextContent(
      "Expected points lost by discarding, top-discard choices and card sorting need discard-quality permission. Practice success or failure does not.",
    );
  });
});
