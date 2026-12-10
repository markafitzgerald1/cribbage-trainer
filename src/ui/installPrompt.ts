export interface InstallPromptEvent extends Event {
  readonly prompt: () => Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

export const installDismissedKey = `cribbage_trainer_install_dismissed${import.meta.env.BASE_URL}`;

// A declined offer comes back only after this long, so a player who said no is not asked on every visit.
const MS_PER_DAY = 86_400_000;
const REOFFER_AFTER_DAYS = 30;
export const INSTALL_REOFFER_AFTER_MS = REOFFER_AFTER_DAYS * MS_PER_DAY;

const held: { event: InstallPromptEvent | null } = { event: null };

export const heldInstallEvent = (): InstallPromptEvent | null => held.event;

export const forgetInstallEvent = (): void => {
  held.event = null;
};

// The browser can fire this once, before React has mounted a listener, so it is held from the moment the app's code runs.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  held.event = event as InstallPromptEvent;
});
window.addEventListener("appinstalled", forgetInstallEvent);

const matchesStandaloneDisplay = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(display-mode: standalone)").matches;

// Older iOS Safari reports a home-screen app only through its own navigator flag, so both are checked.
export const isStandalone = (): boolean =>
  matchesStandaloneDisplay() ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// On iPadOS 13+ the user agent reports a Mac user agent, so touch support is what tells it from a desktop Safari.
export const isIosSafari = (): boolean => {
  const { maxTouchPoints, userAgent } = navigator;
  const isIosDevice =
    /iPad|iPhone|iPod/u.test(userAgent) ||
    (/Macintosh/u.test(userAgent) && maxTouchPoints > 1);
  // Web views lack Safari/, and the other iOS browsers that carry both tokens add their own name.
  const isSafari = /Version\//u.test(userAgent) && /Safari\//u.test(userAgent);
  const isOtherBrowser =
    /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser|Chrome\//u.test(
      userAgent,
    );
  return isIosDevice && isSafari && !isOtherBrowser;
};

// Real Chrome on Android never carries Version/, which only web views and vendor browsers add.
// Chrome on Android only fires the install event once the site has a service worker, but its menu offers install regardless.
export const isAndroidChrome = (): boolean => {
  const { userAgent } = navigator;
  return (
    /Android/u.test(userAgent) &&
    /Chrome\//u.test(userAgent) &&
    !/SamsungBrowser|OPR\/|EdgA\/|YaBrowser|UCBrowser|OPT\/|Silk\/|HuaweiBrowser|MiuiBrowser|FBAV|Instagram|Version\/|; wv\)/u.test(
      userAgent,
    )
  );
};

type RelatedAppsNavigator = Navigator & {
  getInstalledRelatedApps?: (() => Promise<readonly unknown[]>) | null;
};

// Null where the browser cannot say. Chromium answers from the manifest's related_applications, so a browser tab can learn the app is installed.
export const findInstalledApps = (): Promise<readonly unknown[]> | null =>
  (navigator as RelatedAppsNavigator).getInstalledRelatedApps?.() ?? null;

export const wasRecentlyDismissed = (now: number): boolean => {
  try {
    const stored = Number(localStorage.getItem(installDismissedKey));
    return (
      stored > 0 && stored <= now && now - stored < INSTALL_REOFFER_AFTER_MS
    );
  } catch {
    return false;
  }
};

export const recordDismissal = (now: number): void => {
  try {
    localStorage.setItem(installDismissedKey, String(now));
  } catch {
    // Storage errors are swallowed.
  }
};
