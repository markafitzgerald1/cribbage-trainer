import * as classes from "./Modal.module.css";
import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { useModalFocus } from "./useModalFocus";

export interface ModalProps {
  // The dialog's accessible name.
  readonly label: string;
  readonly show: boolean;
  readonly onClose: () => void;
  readonly children: React.ReactNode;
}

const Modal = forwardRef<HTMLDivElement, ModalProps>(
  ({ label, show, onClose, children }, ref) => {
    const panelRef = useRef<HTMLDivElement>(null);
    useImperativeHandle(ref, () => panelRef.current as HTMLDivElement);
    useModalFocus(panelRef, show);

    if (!show) {
      return null;
    }

    return (
      <div className={classes.overlay}>
        <div
          aria-label={label}
          aria-modal="true"
          className={classes.content}
          ref={panelRef}
          role="dialog"
          tabIndex={-1}
        >
          <button
            aria-label="Close modal"
            className={classes.close}
            onClick={onClose}
            type="button"
          >
            X
          </button>
          <div className={classes.body}>{children}</div>
        </div>
      </div>
    );
  },
);

Modal.displayName = "Modal";

export default Modal;
