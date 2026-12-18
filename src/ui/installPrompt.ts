import { subscribeTo } from "./subscribeTo";

export interface InstallPromptEvent extends Event {
  readonly prompt: () => Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

export const installDismissedKey = `cribbage_trainer_install_dismissed${import.meta.env.BASE_URL}`;

// A declined offer comes back only after this long, so a player who said no is not asked on every visit.
const MS_PER_DAY = 86_400_000;
const REOFFER_AFTER_DAYS = 30;
export const INSTALL_REOFFER_AFTER_MS = REOFFER_AFTER_DAYS * MS_PER_DAY;

export interface BrowserInstallState {
  readonly event: InstallPromptEvent | null;
  readonly isInstalled: boolean;
}

const NOTHING_HEARD: BrowserInstallState = { event: null, isInstalled: false };

const held = { state: NOTHING_HEARD };
const listeners = new Set<() => void>();

const publish = (state: BrowserInstallState): void => {
  held.state = state;
  listeners.forEach((listener) => {
    listener();
  });
};

export const readInstallState = (): BrowserInstallState => held.state;

export const subscribeToInstallState = (listener: () => void) =>
  subscribeTo(listeners, listener);

export const forgetInstallEvent = (): void => {
  publish({ ...held.state, event: null });
};

export const resetInstallState = (): void => {
  publish(NOTHING_HEARD);
};

// The browser can fire either of these once, before React has mounted, so both are held from the moment the app's code runs.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  publish({ event: event as InstallPromptEvent, isInstalled: false });
});
window.addEventListener("appinstalled", () => {
  publish({ event: null, isInstalled: true });
});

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

export const canFindInstalledApps = (): boolean =>
  typeof (navigator as RelatedAppsNavigator).getInstalledRelatedApps ===
  "function";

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
