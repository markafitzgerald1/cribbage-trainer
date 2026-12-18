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

export function useInstallPrompt(): InstallPrompt {
  const { event, isInstalled } = useSyncExternalStore(
    subscribeToInstallState,
    readInstallState,
  );
  // Once an offer is used or declined, nothing that arrives later brings one back.
  const [isClosed, setIsClosed] = useState(false);
  // Where the browser can be asked, the menu hint waits for its answer rather than flashing and vanishing.
  const [isAbsent, setIsAbsent] = useState(() => !canFindInstalledApps());
  const clear = useCallback(() => {
    forgetInstallEvent();
    setIsClosed(true);
  }, []);
  const install = useMemo(
    () => (event === null ? null : installThrough(event, clear)),
    [clear, event],
  );

  // Asked at each render, since another tab can record a dismissal and an old one can expire.
  const isEligible = canOffer();

  // An answer from before a dismissal is out of date by the time the offer returns.
  if (!isEligible && isAbsent && canFindInstalledApps()) {
    setIsAbsent(false);
  }

  // Keyed on eligibility, so a tab that mounted during a dismissal still asks once it expires.
  useEffect(() => {
    let isStale = false;
    const answer = (isNoneInstalled: boolean) => {
      if (!isStale) {
        setIsAbsent(isNoneInstalled);
      }
    };
    if (isEligible && isAndroidChrome()) {
      findInstalledApps()?.then(
        (apps) => {
          answer(apps.length === 0);
        },
        () => {
          answer(true);
        },
      );
    }
    return () => {
      isStale = true;
    };
  }, [isEligible]);

  const onDismiss = useCallback(() => {
    recordDecline();
    clear();
  }, [clear]);

  const isOpen = !isClosed && !isInstalled && isEligible;
  const onInstall = isOpen ? install : null;
  const showsIosSteps = isOpen && isIosSafari();
  const showsMenuSteps =
    isOpen && isAbsent && event === null && isAndroidChrome();

  return useMemo(
    () => ({ onDismiss, onInstall, showsIosSteps, showsMenuSteps }),
    [onDismiss, onInstall, showsIosSteps, showsMenuSteps],
  );
}
