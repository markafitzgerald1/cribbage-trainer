import {
  type InstallPromptEvent,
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
}

const canOffer = (): boolean =>
  !isStandalone() && !wasRecentlyDismissed(Date.now());

const recordDecline = () => {
  recordDismissal(Date.now());
};

const installThrough =
  (event: InstallPromptEvent, onUsed: () => void) => () => {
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

export function useInstallPrompt(): InstallPrompt {
  const [showsIosSteps, setShowsIosSteps] = useState(
    () => canOffer() && isIosSafari(),
  );
  const [install, setInstall] = useState<(() => void) | null>(null);

  useEffect(() => {
    const clear = () => {
      setInstall(null);
      setShowsIosSteps(false);
    };
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      if (canOffer()) {
        setInstall(() => installThrough(event as InstallPromptEvent, clear));
      }
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", clear);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", clear);
    };
  }, []);

  const onDismiss = useCallback(() => {
    recordDecline();
    setInstall(null);
    setShowsIosSteps(false);
  }, []);

  return useMemo(
    () => ({ onDismiss, onInstall: install, showsIosSteps }),
    [install, onDismiss, showsIosSteps],
  );
}
