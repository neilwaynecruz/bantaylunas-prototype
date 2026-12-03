import { ClipboardCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  MANUAL_TEMPERATURE_BOUNDS,
  STORAGE_UNIT_NAME,
  TEMPERATURE_LIMITS,
} from "../constants/monitoring";
import {
  getTemperatureStatus,
  roundTemperature,
  TEMPERATURE_STATUS_LABELS,
} from "../logic/temperature";
import { Modal } from "./Modal";
import { StatusBadge } from "./StatusBadge";

interface ManualReadingModalProps {
  deviceOnline: boolean;
  onClose: () => void;
  onConfirm: (temperature: number, note?: string) => void;
}

export function ManualReadingModal({ deviceOnline, onClose, onConfirm }: ManualReadingModalProps) {
  const [temperatureInput, setTemperatureInput] = useState("5.0");
  const [note, setNote] = useState("");
  const [hasEdited, setHasEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedTemp = temperatureInput.trim() === "" ? Number.NaN : Number(temperatureInput);
  const isWithinInputRange =
    Number.isFinite(parsedTemp) &&
    parsedTemp >= MANUAL_TEMPERATURE_BOUNDS.min &&
    parsedTemp <= MANUAL_TEMPERATURE_BOUNDS.max;

  const previewStatus = isWithinInputRange ? getTemperatureStatus(parsedTemp) : null;
  const previewTone = previewStatus === "within" ? "success" : "critical";

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (!temperatureInput.trim() || !Number.isFinite(parsedTemp)) {
      setError("Please enter a valid temperature reading in °C.");
      return;
    }

    if (!isWithinInputRange) {
      setError(
        `Enter a realistic thermometer reading between ${MANUAL_TEMPERATURE_BOUNDS.min}°C and ${MANUAL_TEMPERATURE_BOUNDS.max}°C.`,
      );
      return;
    }

    onConfirm(roundTemperature(parsedTemp), note.trim() || undefined);
  };

  return (
    <Modal
      eyebrow={`Manual backup log · ${STORAGE_UNIT_NAME}`}
      title="Log manual temperature reading"
      description={
        deviceOnline
          ? "Record a physical thermometer verification reading alongside simulated sensor logs."
          : "Record a temporary backup thermometer reading while the simulated sensor is offline."
      }
      hasUnsavedChanges={hasEdited}
      onClose={onClose}
    >
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="manual-temp">Observed temperature (°C)</label>
            <input
              id="manual-temp"
              type="number"
              inputMode="decimal"
              step="0.1"
              min={MANUAL_TEMPERATURE_BOUNDS.min}
              max={MANUAL_TEMPERATURE_BOUNDS.max}
              value={temperatureInput}
              onChange={(event) => {
                setTemperatureInput(event.target.value);
                setHasEdited(true);
                setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "manual-temp-error" : "manual-temp-help"}
            />
            {error ? (
              <span className="field-error" id="manual-temp-error" role="alert">
                {error}
              </span>
            ) : (
              <span className="field-help" id="manual-temp-help">
                Illustrative safe band: {TEMPERATURE_LIMITS.min}°C–{TEMPERATURE_LIMITS.max}°C.
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="manual-note">Short observation note (optional)</label>
            <input
              id="manual-note"
              type="text"
              maxLength={120}
              value={note}
              placeholder="e.g., Checked backup dial thermometer inside vaccine fridge"
              onChange={(event) => {
                setNote(event.target.value);
                setHasEdited(true);
              }}
            />
          </div>

          <div className="manual-preview" aria-live="polite">
            <div>
              <span>Recorded as</span>
              <strong>Manual reading</strong>
            </div>
            <div>
              <span>Condition check</span>
              {previewStatus ? (
                <div className="qty-preview__result">
                  <strong className="number">{parsedTemp.toFixed(1)}°C</strong>
                  <StatusBadge tone={previewTone}>
                    {TEMPERATURE_STATUS_LABELS[previewStatus]}
                  </StatusBadge>
                </div>
              ) : (
                <strong className="qty-preview__invalid">Enter valid °C</strong>
              )}
            </div>
          </div>

          {!deviceOnline && (
            <p className="detail-note">
              Logging a manual reading preserves an honest audit trail and does not mark the
              simulated sensor back online.
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="button button--secondary" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="button button--primary">
              <ClipboardCheck /> Save manual reading
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
