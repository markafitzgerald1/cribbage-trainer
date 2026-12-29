import {
  type InstallPromptEvent,
  canFindInstalledApps,
  findInstalledApps,
  forgetInstallEvent,
  installDismissedKey,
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

const subscribeToDismissal = (notify: () => void) => {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === installDismissedKey || key === null) {
      notify();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
  };
};

const recordDecline = () => {
  recordDismissal(Date.now());
};

const installThrough = (
  event: InstallPromptEvent,
  onUsed: () => void,
  onFailure: () => void,
) => {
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
      }, onFailure);
  };
};

export function useInstallPrompt(): InstallPrompt {
  const { event, isInstalled } = useSyncExternalStore(
    subscribeToInstallState,
    readInstallState,
  );
  const [isClosed, setIsClosed] = useState(false);
  // Where the browser can be asked, the menu hint waits for its answer rather than flashing and vanishing.
  const [isAbsent, setIsAbsent] = useState(() => !canFindInstalledApps());
  const clear = useCallback(() => {
    forgetInstallEvent();
    setIsClosed(true);
  }, []);
  const install = useMemo(
    () =>
      event === null
        ? null
        : installThrough(event, clear, () => setIsClosed(false)),
    [clear, event],
  );

  const isEligible = useSyncExternalStore(subscribeToDismissal, canOffer);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => {
      setIsAbsent(!canFindInstalledApps());
      setRevision((previous) => previous + 1);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    const onPageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted) {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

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
  }, [isEligible, revision]);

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
