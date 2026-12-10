import {
  type InstallPromptEvent,
  findInstalledApps,
  forgetInstallEvent,
  heldInstallEvent,
  isAndroidChrome,
  isIosSafari,
  isStandalone,
  recordDismissal,
  wasRecentlyDismissed,
} from "../ui/installPrompt";
import { useCallback, useEffect, useMemo, useState } from "react";

export interface InstallPrompt {
  readonly onDismiss: () => void;
  // Null when the browser has not offered an install, which is always the case on iOS.
  readonly onInstall: (() => void) | null;
  readonly showsIosSteps: boolean;
  // Android Chrome that has not offered an install event: the browser menu is the way in.
  readonly showsMenuSteps: boolean;
}

const canOffer = (): boolean =>
  !isStandalone() && !wasRecentlyDismissed(Date.now());

const canOfferMenuSteps = (): boolean => canOffer() && isAndroidChrome();

const recordDecline = () => {
  recordDismissal(Date.now());
};

const installThrough = (event: InstallPromptEvent, onUsed: () => void) => {
  let used = false;
  return () => {
    if (used) {
      return;
    }
    used = true;
    onUsed();
    event
      .prompt()
      .then(() => event.userChoice)
      .then(({ outcome }) => {
        if (outcome === "dismissed") {
          recordDecline();
        }
      }, recordDecline);
  };
};

const stillWanted = (
  event: InstallPromptEvent | null,
): InstallPromptEvent | null => (canOffer() ? event : null);

export function useInstallPrompt(): InstallPrompt {
  const [showsIosSteps, setShowsIosSteps] = useState(
    () => canOffer() && isIosSafari(),
  );
  const installedApps = useMemo(() => findInstalledApps(), []);
  // Where the browser can be asked, the hint waits for its answer rather than flashing and vanishing.
  const [showsMenuSteps, setShowsMenuSteps] = useState(
    () => installedApps === null && canOfferMenuSteps(),
  );
  const [offered, setOffered] = useState(() => stillWanted(heldInstallEvent()));
  const clear = useCallback(() => {
    forgetInstallEvent();
    setOffered(null);
    setShowsIosSteps(false);
    setShowsMenuSteps(false);
  }, []);
  const install = useMemo(
    () => (offered === null ? null : installThrough(offered, clear)),
    [clear, offered],
  );

  useEffect(() => {
    let isStale = false;
    const showMenuUnlessInstalled = (apps: readonly unknown[]) => {
      if (!isStale && apps.length === 0 && canOfferMenuSteps()) {
        setShowsMenuSteps(true);
      }
    };
    installedApps?.then(showMenuUnlessInstalled, () => {
      showMenuUnlessInstalled([]);
    });
    const handleInstalled = () => {
      isStale = true;
      clear();
    };
    const handleBeforeInstall = (event: Event) => {
      const next = stillWanted(event as InstallPromptEvent);
      if (next !== null) {
        setOffered(next);
      }
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      isStale = true;
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, [clear, installedApps]);

  const onDismiss = useCallback(() => {
    recordDecline();
    clear();
  }, [clear]);

  return useMemo(
    () => ({
      onDismiss,
      onInstall: install,
      showsIosSteps,
      showsMenuSteps,
    }),
    [install, onDismiss, showsIosSteps, showsMenuSteps],
  );
}
