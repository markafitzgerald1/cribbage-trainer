import * as classes from "./InstallBannerView.module.css";
import type { InstallPrompt } from "./useInstallPrompt";
import { createPortal } from "react-dom";

const installMessage = ({
  onInstall,
  showsIosSteps,
}: Pick<InstallPrompt, "onInstall" | "showsIosSteps">): string => {
  if (onInstall !== null) {
    return "Install Cribbage Trainer to play it like an app.";
  }
  return showsIosSteps
    ? "Install Cribbage Trainer: tap the Share button in Safari, then \u201cAdd to Home Screen\u201d."
    : "Install Cribbage Trainer: open the browser menu (the three dots), then tap \u201cInstall and create shortcut\u201d, \u201cInstall app\u201d or \u201cAdd to Home screen\u201d.";
};

export function InstallBannerView({
  onDismiss,
  onInstall,
  showsIosSteps,
  showsMenuSteps,
}: InstallPrompt) {
  if (onInstall === null && !showsIosSteps && !showsMenuSteps) {
    return null;
  }
  return createPortal(
    <section
      aria-label="Install Cribbage Trainer"
      className={classes.installBanner}
    >
      <p>{installMessage({ onInstall, showsIosSteps })}</p>
      <div className={classes.installActions}>
        {onInstall === null ? null : (
          <button
            className={classes.installButton}
            onClick={onInstall}
            type="button"
          >
            Install
          </button>
        )}
        <button
          className={classes.installButton}
          onClick={onDismiss}
          type="button"
        >
          Not now
        </button>
      </div>
    </section>,
    document.body,
  );
}
