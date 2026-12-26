import * as classes from "./InstallBannerView.module.css";
import type { InstallPrompt } from "./useInstallPrompt";

const installMessage = ({
  onInstall,
  showsIosSteps,
}: Pick<InstallPrompt, "onInstall" | "showsIosSteps">): string => {
  if (onInstall !== null) {
    return "Play Cribbage Trainer like an app.";
  }
  return showsIosSteps
    ? "Install as an app: tap Share in Safari, then \u201cAdd to Home Screen\u201d."
    : "Install as an app: in the browser menu, tap \u201cInstall and create shortcut\u201d, \u201cInstall app\u201d or \u201cAdd to Home screen\u201d.";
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
  return (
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
    </section>
  );
}
