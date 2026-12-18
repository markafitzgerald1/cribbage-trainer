import * as classes from "./AnalyticsConsentDialog.module.css";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Modal from "./Modal";
import { PrivacyPolicy } from "./PrivacyPolicy";

const unsavedChoiceNotice =
  "Trainer analytics is off in this tab. We couldn't save your choice.";

const FADE_DELAY_MS = 5000;

type AnalyticsConsentDialogProps = {
  // eslint-disable-next-line react/require-default-props
  readonly consent?: boolean | null;
  // eslint-disable-next-line react/require-default-props
  readonly decisionQualityConsented?: boolean;
  // eslint-disable-next-line react/require-default-props
  readonly isPolicyUpdate?: boolean;
  readonly onChange: (value: boolean) => void;
  // Required rather than defaulted: a no-op default would swallow an answer to the update and ask again on the next load.
  readonly onPolicyUpdateChoice: (accepted: boolean) => void;
  // Separate from onChange, so accepting one named measurement cannot grant another the user has not been asked about.
  readonly onAllowDecisionQuality: () => void;
  // eslint-disable-next-line react/require-default-props
  readonly wasInitiallyConsented?: boolean;
  readonly withdrawalUnsaved?: boolean;
};

const useModalEventListeners = (
  showModal: boolean,
  handleKeyDown: (event: KeyboardEvent) => void,
  handleClickOutside: (event: MouseEvent) => void,
) => {
  useEffect(() => {
    if (showModal) {
      document.addEventListener("keydown", handleKeyDown);
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showModal, handleClickOutside, handleKeyDown]);
};

const FADE_TRANSITION_MS = 800;

interface FadeState {
  isFading: boolean;
  isFadedOut: boolean;
  isSettingsOpen: boolean;
}

interface FadeSetters {
  setIsFading: (value: boolean) => void;
  setIsFadedOut: (value: boolean) => void;
}

const useFadeOutTimer = (
  consent: boolean | null,
  fadeState: FadeState,
  setters: FadeSetters,
) => {
  useEffect(() => {
    if (
      consent !== null &&
      !fadeState.isFadedOut &&
      !fadeState.isSettingsOpen
    ) {
      const fadeTimer = setTimeout(() => {
        setters.setIsFading(true);
      }, FADE_DELAY_MS);
      const removeTimer = setTimeout(() => {
        setters.setIsFadedOut(true);
        setters.setIsFading(false);
      }, FADE_DELAY_MS + FADE_TRANSITION_MS);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(removeTimer);
      };
    }
    return () => {
      // No cleanup needed when consent is null or already faded
    };
  }, [consent, fadeState.isFadedOut, fadeState.isSettingsOpen, setters]);
};

const getDialogClassName = (
  isFadedOut: boolean,
  isFading: boolean,
  shouldAnimate: boolean,
): string => {
  if (isFadedOut) {
    return shouldAnimate
      ? classes.analyticsConsentDialogMinimalAnimated
      : classes.analyticsConsentDialogMinimal;
  }
  if (isFading) {
    return classes.analyticsConsentDialogFading;
  }
  return classes.analyticsConsentDialog;
};

const renderDecisionQualityOffer = (
  privacyPolicyLink: ReactNode,
  onAllow: () => void,
) => (
  <>
    <p>
      Discard decision-quality measurement is off. It stays off until you accept
      the updated {privacyPolicyLink}.
    </p>
    <button
      onClick={onAllow}
      type="button"
    >
      Allow decision-quality measurements
    </button>
  </>
);

const renderPolicyUpdate = (
  privacyPolicyLink: ReactNode,
  actions: {
    readonly handlePolicyAccept: () => void;
    readonly handlePolicyDecline: () => void;
  },
) => (
  <>
    <h2>Analytics Consent Update</h2>
    {/* Kept to roughly the first-run message's length: both land in the same height-tight side-by-side grid cell, where the extra lines push these buttons off a phone-landscape screen. */}
    <p>
      Our {privacyPolicyLink} now also covers card-free discard quality: dealer
      or pone, the expected points the discard gave up, and whether it was the
      top choice. No card is ever sent, and declining leaves analytics as it is.
    </p>
    <button
      onClick={actions.handlePolicyAccept}
      type="button"
    >
      Accept
    </button>
    <button
      onClick={actions.handlePolicyDecline}
      type="button"
    >
      Decline
    </button>
  </>
);

export function AnalyticsConsentDialog({
  consent = null,
  decisionQualityConsented = false,
  isPolicyUpdate = false,
  onAllowDecisionQuality,
  onChange,
  onPolicyUpdateChoice,
  wasInitiallyConsented = false,
  withdrawalUnsaved,
}: AnalyticsConsentDialogProps) {
  const [showModal, setShowModal] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isFadedOut, setIsFadedOut] = useState(
    consent !== null && !isPolicyUpdate,
  );
  const [isFading, setIsFading] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const privacyPolicyRef = useRef<HTMLDivElement>(null);

  const displayModal = useCallback(() => {
    setShowModal(true);
  }, []);

  const hideModal = useCallback(() => {
    setShowModal(false);
  }, []);

  const handleAccept = useCallback(() => {
    setIsSettingsOpen(false);
    onChange(true);
  }, [onChange]);

  const handleDecline = useCallback(() => {
    setIsSettingsOpen(false);
    onChange(false);
  }, [onChange]);

  // One memo rather than two, because the component is at its statement limit and both are the same kind of thing: click handlers that carry no state of their own.
  const actions = useMemo(
    () => ({
      // Unlike the first-run Accept, this leaves the panel open: a measurement declined on its own stays declined, and its offer is right here to be seen.
      handleAllowAnalytics: () => {
        onChange(true);
      },
      handleDismiss: () => {
        setIsSettingsOpen(false);
        setIsFadedOut(true);
        setIsFading(false);
      },
      handleDisplay: () => {
        setIsFadedOut(false);
        setIsFading(false);
        setIsSettingsOpen(true);
      },
      handlePolicyAccept: () => {
        onPolicyUpdateChoice(true);
      },
      handlePolicyDecline: () => {
        onPolicyUpdateChoice(false);
      },
    }),
    [onChange, onPolicyUpdateChoice],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        hideModal();
      }
    },
    [hideModal],
  );

  const handleClickOutside = useCallback(
    (event: MouseEvent) => {
      const modalElement = modalRef.current;
      const privacyPolicyElement = privacyPolicyRef.current;
      if (
        modalElement &&
        !modalElement.contains(event.target as Node) &&
        privacyPolicyElement &&
        !privacyPolicyElement.contains(event.target as Node)
      ) {
        hideModal();
      }
    },
    [hideModal],
  );

  useModalEventListeners(showModal, handleKeyDown, handleClickOutside);

  const fadeSetters = useMemo(
    () => ({ setIsFadedOut, setIsFading }),
    [setIsFadedOut, setIsFading],
  );
  useFadeOutTimer(
    // A pending policy choice must stay on screen, and the timer fades anything already answered.
    isPolicyUpdate ? null : consent,
    { isFadedOut, isFading, isSettingsOpen },
    fadeSetters,
  );

  const PrivacyPolicyLink = (
    <button
      className={classes.privacyPolicyLink}
      onClick={displayModal}
      type="button"
    >
      Privacy Policy
    </button>
  );

  const renderConsentMessage = () => {
    if (isFadedOut) {
      return (
        <div className={classes.preferenceLinks}>
          {PrivacyPolicyLink}
          <span aria-hidden="true"> · </span>
          <button
            className={classes.privacyPolicyLink}
            onClick={actions.handleDisplay}
            type="button"
          >
            Analytics Settings
          </button>
        </div>
      );
    }

    if (isSettingsOpen) {
      return (
        <>
          <h2>Analytics Settings</h2>
          <p>
            Analytics is currently {consent ? "enabled" : "disabled"}. You can
            change that choice at any time.
          </p>
          {consent === true &&
            !decisionQualityConsented &&
            renderDecisionQualityOffer(
              PrivacyPolicyLink,
              onAllowDecisionQuality,
            )}
          {consent ? (
            <button
              onClick={handleDecline}
              type="button"
            >
              Disable analytics
            </button>
          ) : (
            <button
              onClick={actions.handleAllowAnalytics}
              type="button"
            >
              Allow analytics
            </button>
          )}
          <button
            onClick={actions.handleDismiss}
            type="button"
          >
            Close
          </button>
        </>
      );
    }

    if (isPolicyUpdate) {
      return renderPolicyUpdate(PrivacyPolicyLink, actions);
    }

    switch (consent) {
      case true:
        return (
          <>
            Thank you! Analytics cookies and card-free interaction measurements
            help us improve the site. For more details, please see our{" "}
            {PrivacyPolicyLink}.
          </>
        );
      case false:
        return (
          <>
            Analytics is disabled.{" "}
            {withdrawalUnsaved ? "" : "Nothing is sent to Google Analytics. "}
            You can find more information in our {PrivacyPolicyLink}.
          </>
        );
      case null:
      default:
        return (
          <>
            <h2>Analytics Consent</h2>
            <p>
              Google Analytics remains off unless you accept. Accepting permits
              analytics cookies and card-free interaction measurements that help
              us improve the site. See our {PrivacyPolicyLink} for more details.
            </p>
            <button
              onClick={handleAccept}
              type="button"
            >
              Accept
            </button>
            <button
              onClick={handleDecline}
              type="button"
            >
              Decline
            </button>
          </>
        );
    }
  };

  const dialogClassName = getDialogClassName(
    isFadedOut,
    isFading,
    !wasInitiallyConsented,
  );

  return (
    <div className={dialogClassName}>
      {withdrawalUnsaved ? (
        <p aria-live="polite">{unsavedChoiceNotice}</p>
      ) : null}
      {renderConsentMessage()}
      <Modal
        onClose={hideModal}
        ref={modalRef}
        show={showModal}
      >
        <PrivacyPolicy ref={privacyPolicyRef} />
      </Modal>
    </div>
  );
}

AnalyticsConsentDialog.defaultProps = { withdrawalUnsaved: false };
