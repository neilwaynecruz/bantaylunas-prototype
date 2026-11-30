import { AlertTriangle, CheckCircle2, Info, Undo2 } from "lucide-react";
import { useAppState } from "../state/AppState";
import type { Toast } from "../types";

function getToastIcon(tone: Toast["tone"]) {
  if (tone === "success") return <CheckCircle2 />;
  if (tone === "error") return <AlertTriangle />;

  return <Info />;
}

export function ToastRegion() {
  const { toast, canUndo, undoLastAction } = useAppState();

  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toast && (
        <div className={`toast toast--${toast.tone}`} key={toast.id} role="status">
          {getToastIcon(toast.tone)}
          <span className="toast__message">{toast.message}</span>
          {toast.canUndo && canUndo && (
            <button type="button" className="toast__undo" onClick={undoLastAction}>
              <Undo2 /> Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
