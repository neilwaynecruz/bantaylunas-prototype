import { AlertTriangle, X } from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useDialogFocusTrap } from "../hooks/useDialogFocusTrap";

interface ModalProps {
  title: string;
  className?: string;
  eyebrow?: string;
  description?: string;
  hasUnsavedChanges?: boolean;
  onClose: () => void;
  children: ReactNode | ((requestClose: () => void) => ReactNode);
}

export function Modal({
  title,
  className,
  eyebrow = "Inventory record",
  description,
  hasUnsavedChanges = false,
  onClose,
  children,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const requestClose = useCallback(() => {
    if (hasUnsavedChanges && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }, [hasUnsavedChanges, confirmDiscard, onClose]);

  useDialogFocusTrap(panelRef, requestClose);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && requestClose()}
    >
      <div
        ref={panelRef}
        className={className ? `modal-panel ${className}` : "modal-panel"}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={requestClose}
            aria-label="Close dialog"
          >
            <X />
          </button>
        </div>

        {confirmDiscard && (
          <div className="discard-banner" role="alertdialog" aria-label="Confirm discard changes">
            <AlertTriangle />
            <div>
              <strong>Discard unsaved changes?</strong>
              <p>Your edits have not been saved yet.</p>
            </div>
            <div className="discard-banner__actions">
              <button
                type="button"
                className="button button--secondary button--compact"
                onClick={() => setConfirmDiscard(false)}
              >
                Keep editing
              </button>
              <button
                type="button"
                className="button button--danger button--compact"
                onClick={onClose}
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {typeof children === "function" ? children(requestClose) : children}
      </div>
    </div>
  );
}
