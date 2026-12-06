import { InstallBannerView } from "./InstallBannerView";
import { useInstallPrompt } from "./useInstallPrompt";

export function InstallBanner() {
  const { onDismiss, onInstall, showsIosSteps } = useInstallPrompt();
  return (
    <InstallBannerView
      onDismiss={onDismiss}
      onInstall={onInstall}
      showsIosSteps={showsIosSteps}
    />
  );
}
