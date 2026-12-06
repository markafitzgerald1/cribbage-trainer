import * as classes from "./InstallBannerView.module.css";
import type { InstallPrompt } from "./useInstallPrompt";

export function InstallBannerView({
  onDismiss,
  onInstall,
  showsIosSteps,
}: InstallPrompt) {
  if (onInstall === null && !showsIosSteps) {
    return null;
  }
  return (
    <section
      aria-label="Install Cribbage Trainer"
      className={classes.installBanner}
    >
      {onInstall === null ? (
        <p>
          Install Cribbage Trainer: tap the Share button in Safari, then
          &ldquo;Add to Home Screen&rdquo;.
        </p>
      ) : (
        <p>Install Cribbage Trainer to play it like an app, even offline.</p>
      )}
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
