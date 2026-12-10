import {
  type InstallPromptEvent,
  canFindInstalledApps,
  findInstalledApps,
  forgetInstallEvent,
  isAndroidChrome,
  isIosSafari,
  isStandalone,
  readInstallState,
  recordDismissal,
  subscribeToInstallState,
  wasRecentlyDismissed,
} from "../ui/installPrompt";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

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
  const { event, isInstalled } = useSyncExternalStore(
    subscribeToInstallState,
    readInstallState,
  );
  // Once an offer is used or declined, nothing that arrives later brings one back.
  const [isClosed, setIsClosed] = useState(() => !canOffer());
  // Where the browser can be asked, the menu hint waits for its answer rather than flashing and vanishing.
  const [isAbsent, setIsAbsent] = useState(() => !canFindInstalledApps());
  const offered = useMemo(() => stillWanted(event), [event]);
  const clear = useCallback(() => {
    forgetInstallEvent();
    setIsClosed(true);
  }, []);
  const install = useMemo(
    () => (offered === null ? null : installThrough(offered, clear)),
    [clear, offered],
  );

  useEffect(() => {
    if (canOfferMenuSteps()) {
      findInstalledApps()?.then(
        (apps) => {
          setIsAbsent(apps.length === 0);
        },
        () => {
          setIsAbsent(true);
        },
      );
    }
  }, []);

  const onDismiss = useCallback(() => {
    recordDecline();
    clear();
  }, [clear]);

  const isOpen = !isClosed && !isInstalled;
  const onInstall = isOpen ? install : null;
  const showsIosSteps = isOpen && isIosSafari();
  const showsMenuSteps =
    isOpen && isAbsent && offered === null && isAndroidChrome();

  return useMemo(
    () => ({ onDismiss, onInstall, showsIosSteps, showsMenuSteps }),
    [onDismiss, onInstall, showsIosSteps, showsMenuSteps],
  );
}
