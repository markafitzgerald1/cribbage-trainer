import { describe, expect, it, jest } from "@jest/globals";
import {
  loadGoogleAnalytics,
  updateLoadedAnalyticsConsent,
} from "./loadGoogleAnalytics";
import { storeFromAnotherTab } from "./trackEvent.test.common";

describe("loadGoogleAnalytics", () => {
  const clearGoogleAnalytics = () => {
    delete window.dataLayer;
    delete window.gtag;
    document.head
      .querySelectorAll('script[src*="googletagmanager.com/gtag/js"]')
      .forEach((script) => {
        script.remove();
      });
    // Stored consent is in place, so each test isolates what it varies.
    storeFromAnotherTab("true");
  };

  const dataLayerEntriesAsArrays = (): unknown[][] =>
    window.dataLayer!.map((entry): unknown[] =>
      Array.from(entry as ArrayLike<unknown>),
    );

  const measurementId = "test-measurement-id";

  const captureConfigEntry = (referrer: string): unknown => {
    const referrerSpy = jest
      .spyOn(document, "referrer", "get")
      .mockReturnValue(referrer);

    try {
      loadGoogleAnalytics(true, measurementId);
      const [, , , configEntry] = dataLayerEntriesAsArrays();
      return configEntry;
    } finally {
      referrerSpy.mockRestore();
      window.history.replaceState(null, "", "/");
    }
  };

  const googleAnalyticsScriptSelector =
    'script[src*="googletagmanager.com/gtag/js"]';
  const queryFreePageSettings = {
    allow_google_signals: false,
    cookie_expires: 33_696_000,
    cookie_update: false,
    page_location: "http://localhost/",
    page_referrer: "",
  };
  const deniedConsentSettings = {
    ad_personalization: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    analytics_storage: "denied",
  };
  const grantedAnalyticsConsentSettings = {
    ...deniedConsentSettings,
    analytics_storage: "granted",
  };

  const writeFromAnotherTab = (storedConsent: string | null) => {
    storeFromAnotherTab(storedConsent);
    window.dispatchEvent(new StorageEvent("storage"));
  };

  // A reload request is what raises jsdom's unimplemented navigation error.
  const loadWithStoredConsent = () => {
    const navigation = jest.spyOn(console, "error").mockReturnValue();
    clearGoogleAnalytics();
    loadGoogleAnalytics(true, measurementId);
    return navigation;
  };

  it.each([
    { consented: null, measurementId: null },
    { consented: false, measurementId: null },
    { consented: true, measurementId: null },
    { consented: null, measurementId },
    { consented: false, measurementId },
  ])(
    "does not initialize Google Analytics with consent $consented and measurement ID $measurementId",
    ({ consented, measurementId: currentMeasurementId }) => {
      clearGoogleAnalytics();
      using listen = jest.spyOn(window, "addEventListener");

      loadGoogleAnalytics(consented, currentMeasurementId);

      // A tab with no tag must not reload on another tab's writes.
      expect(listen).not.toHaveBeenCalled();

      expect(window.dataLayer).toBeUndefined();
      expect(
        document.head.querySelector(googleAnalyticsScriptSelector),
      ).toBeNull();
    },
  );

  it("initializes basic consent mode only after consent is granted", () => {
    clearGoogleAnalytics();

    loadGoogleAnalytics(true, measurementId);

    expect(dataLayerEntriesAsArrays()).toStrictEqual([
      ["consent", "default", deniedConsentSettings],
      ["consent", "update", grantedAnalyticsConsentSettings],
      ["js", expect.any(Date)],
      ["config", measurementId, queryFreePageSettings],
    ]);

    const script = document.head.querySelector<HTMLScriptElement>(
      googleAnalyticsScriptSelector,
    )!;

    expect(script.src).toBe(
      `https://www.googletagmanager.com/gtag/js?id=${measurementId}`,
    );
    expect(script.async).toBe(true);
  });

  it("does not initialize Google Analytics more than once", () => {
    clearGoogleAnalytics();

    loadGoogleAnalytics(true, measurementId);
    loadGoogleAnalytics(true, measurementId);
    loadGoogleAnalytics(false, measurementId);

    expect(dataLayerEntriesAsArrays()).toHaveLength(4);
    expect(
      document.head.querySelectorAll(googleAnalyticsScriptSelector),
    ).toHaveLength(1);
  });

  it("initializes alongside a data layer another tag already created", () => {
    clearGoogleAnalytics();
    const foreignEntry = { event: "from-another-tag" };
    window.dataLayer = [foreignEntry];
    const ownCommandCount = 4;

    loadGoogleAnalytics(true, measurementId);

    expect(window.dataLayer[0]).toBe(foreignEntry);
    expect(window.dataLayer).toHaveLength(ownCommandCount + 1);
    expect(
      document.head.querySelector(googleAnalyticsScriptSelector),
    ).not.toBeNull();
  });

  it("removes card state from consented page and referrer URLs", () => {
    clearGoogleAnalytics();
    window.history.replaceState(
      null,
      "",
      "/cribbage-trainer/pr/679/?hand=AS,2H,3D,4C,5D,6H&discard=AS,2H#result",
    );
    const configEntry = captureConfigEntry(
      "https://example.com/cribbage-trainer/?hand=KC,QD&seed=private#cards",
    );

    expect(configEntry).toStrictEqual([
      "config",
      measurementId,
      {
        allow_google_signals: false,
        cookie_expires: 33_696_000,
        cookie_update: false,
        page_location: "http://localhost/cribbage-trainer/pr/679/",
        page_referrer: "https://example.com/",
      },
    ]);
  });

  it.each(["false", null])(
    "denies consent and reloads once after another tab stores %s",
    (storedConsent) => {
      using navigation = loadWithStoredConsent();

      writeFromAnotherTab(storedConsent);
      writeFromAnotherTab(storedConsent);

      expect(navigation).toHaveBeenCalledTimes(1);
      expect(dataLayerEntriesAsArrays().slice(4)).toStrictEqual([
        ["consent", "update", deniedConsentSettings],
      ]);
    },
  );

  describe("after a withdrawal", () => {
    it("opts the loaded tag out before reloading after another tab withdraws", () => {
      using navigation = loadWithStoredConsent();
      const optOutFlag = `ga-disable-${measurementId}`;
      Reflect.deleteProperty(window, optOutFlag);
      const flagAtReload: unknown[] = [];
      navigation.mockImplementation(() => {
        flagAtReload.push(Reflect.get(window, optOutFlag));
      });

      writeFromAnotherTab("false");

      expect(flagAtReload).toStrictEqual([true]);
    });

    it("lifts the opt-out when consent is granted again without a reload", () => {
      loadWithStoredConsent()[Symbol.dispose]();
      updateLoadedAnalyticsConsent(false);

      updateLoadedAnalyticsConsent(true);

      expect(Reflect.get(window, `ga-disable-${measurementId}`)).toBe(false);
    });

    it("reloads a restored page that missed the storage event", () => {
      using navigation = loadWithStoredConsent();
      const restored = new PageTransitionEvent("pageshow", { persisted: true });

      window.dispatchEvent(new PageTransitionEvent("pageshow"));
      storeFromAnotherTab("false");
      window.dispatchEvent(restored);
      window.dispatchEvent(restored);

      storeFromAnotherTab("false");
      window.dispatchEvent(new Event("pageshow"));
      window.dispatchEvent(new Event("pageshow"));

      expect(navigation).toHaveBeenCalledTimes(1);
    });
  });

  it("does not initialize when consent was withdrawn after the caller read it", () => {
    clearGoogleAnalytics();
    storeFromAnotherTab("false");

    loadGoogleAnalytics(true, measurementId);

    expect(
      document.head.querySelector(googleAnalyticsScriptSelector),
    ).toBeNull();
    expect(window.dataLayer).toBeUndefined();
  });

  it("stays loaded while another tab leaves analytics allowed", () => {
    using navigation = loadWithStoredConsent();

    writeFromAnotherTab("true");

    expect(navigation).not.toHaveBeenCalled();
    expect(dataLayerEntriesAsArrays()).toHaveLength(4);
  });
});
