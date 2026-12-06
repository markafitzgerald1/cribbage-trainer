export interface InstallPromptEvent extends Event {
  readonly prompt: () => Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

export const installDismissedKey = `cribbage_trainer_install_dismissed${import.meta.env.BASE_URL}`;

// A declined offer comes back only after this long, so a player who said no is not asked on every visit.
const MS_PER_DAY = 86_400_000;
const REOFFER_AFTER_DAYS = 30;
export const INSTALL_REOFFER_AFTER_MS = REOFFER_AFTER_DAYS * MS_PER_DAY;

const matchesStandaloneDisplay = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(display-mode: standalone)").matches;

// Safari on iOS has no display-mode media query for a home-screen app, only its own navigator flag.
export const isStandalone = (): boolean =>
  matchesStandaloneDisplay() ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// On iPadOS 13+ the user agent reports a Mac user agent, so touch support is what tells it from a desktop Safari.
export const isIosSafari = (): boolean => {
  const { maxTouchPoints, userAgent } = navigator;
  const isIosDevice =
    /iPad|iPhone|iPod/u.test(userAgent) ||
    (/Macintosh/u.test(userAgent) && maxTouchPoints > 1);
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/u.test(userAgent);
  return isIosDevice && !isOtherBrowser;
};

// Chrome on Android only fires the install event once the site has a service worker, but its menu offers install regardless.
export const isAndroidChrome = (): boolean => {
  const { userAgent } = navigator;
  return (
    /Android/u.test(userAgent) &&
    /Chrome\//u.test(userAgent) &&
    !/SamsungBrowser|OPR|EdgA|YaBrowser|UCBrowser|; wv\)/u.test(userAgent)
  );
};

export const wasRecentlyDismissed = (now: number): boolean => {
  try {
    const stored = Number(localStorage.getItem(installDismissedKey));
    return stored > 0 && now - stored < INSTALL_REOFFER_AFTER_MS;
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
