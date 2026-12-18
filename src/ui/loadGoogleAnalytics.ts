import {
  hasPersistedAnalyticsConsent,
  hasStoredAnalyticsConsent,
} from "./analyticsConsent";
import { gtag } from "./gtag";

type AnalyticsStorageConsent = "denied" | "granted";

const THIRTEEN_MONTHS_IN_SECONDS = 33_696_000;

const getConsentSettings = (analyticsStorage: AnalyticsStorageConsent) => ({
  // eslint-disable-next-line camelcase
  ad_personalization: "denied",
  // eslint-disable-next-line camelcase
  ad_storage: "denied",
  // eslint-disable-next-line camelcase
  ad_user_data: "denied",
  // eslint-disable-next-line camelcase
  analytics_storage: analyticsStorage,
});

const sanitizePageUrl = (url: string): string => {
  const parsedUrl = new URL(url);
  return `${parsedUrl.origin}${parsedUrl.pathname}`;
};

const sanitizeReferrerUrl = (url: string): string => {
  if (url === "") {
    return "";
  }

  return `${new URL(url).origin}/`;
};

const getPageSettings = () => ({
  // eslint-disable-next-line camelcase
  allow_google_signals: false,
  // eslint-disable-next-line camelcase
  cookie_expires: THIRTEEN_MONTHS_IN_SECONDS,
  // eslint-disable-next-line camelcase
  cookie_update: false,
  // Never send URL state containing cards, discards, roles, or seeds.
  // eslint-disable-next-line camelcase
  page_location: sanitizePageUrl(window.location.href),
  // eslint-disable-next-line camelcase
  page_referrer: sanitizeReferrerUrl(document.referrer),
});

const GOOGLE_TAG_SELECTOR = 'script[src*="googletagmanager.com/gtag/js"]';

// The flag is what stops the tag: denial still pings, and a closing page sends one more hit.
export const updateLoadedAnalyticsConsent = (consented: boolean) => {
  document
    .querySelectorAll<HTMLScriptElement>(GOOGLE_TAG_SELECTOR)
    .forEach((script) => {
      const measurementId = new URL(script.src).searchParams.get("id");
      Reflect.set(window, `ga-disable-${measurementId}`, !consented);
      gtag(
        "consent",
        "update",
        getConsentSettings(consented ? "granted" : "denied"),
      );
    });
};

// A withdrawal elsewhere reaches this page only through storage.
// A page restored by Back may have missed the event, so it checks again.
const reloadAfterWithdrawal = () => {
  if (hasPersistedAnalyticsConsent()) {
    return;
  }
  window.removeEventListener("storage", reloadAfterWithdrawal);
  window.removeEventListener("pageshow", reloadAfterWithdrawal);
  // A denied tag still sends cookieless pings, so only a reload removes it.
  updateLoadedAnalyticsConsent(false);
  window.location.reload();
};

export function loadGoogleAnalytics(
  consented: boolean | null,
  measurementId: string | null,
) {
  // Our own injected tag is the only sound record of having initialized.
  // A data layer can belong to an extension or another tag, and treating that as initialized would silently leave accepted consent with no analytics.
  // The caller's choice can predate a withdrawal in another tab, whose storage event may already have passed.
  if (
    consented !== true ||
    !hasStoredAnalyticsConsent() ||
    !measurementId ||
    document.querySelector(GOOGLE_TAG_SELECTOR)
  ) {
    return;
  }

  window.dataLayer ??= [];
  gtag("consent", "default", getConsentSettings("denied"));
  gtag("consent", "update", getConsentSettings("granted"));
  gtag("js", new Date());
  gtag("config", measurementId, getPageSettings());

  const script = document.createElement("script");
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  script.async = true;
  document.head.appendChild(script);
  window.addEventListener("storage", reloadAfterWithdrawal);
  window.addEventListener("pageshow", reloadAfterWithdrawal);
}
