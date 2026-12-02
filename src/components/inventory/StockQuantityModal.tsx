import { useState, type FormEvent } from "react";
import { STOCK_MOVEMENT_REASONS } from "../../constants/monitoring";
import {
  calculateUpdatedQuantity,
  getStockStatus,
  getStockStatusTone,
  pluralizeUnit,
  STOCK_STATUS_LABELS,
  type QuantityUpdateMode,
} from "../../logic/inventory";
import type { InventoryItem, StockMovementReason } from "../../types";
import { Modal } from "../Modal";
import { StatusBadge } from "../StatusBadge";

interface StockQuantityModalProps {
  item: InventoryItem;
  onClose: () => void;
  onConfirm: (id: string, nextQuantity: number, reason: StockMovementReason, note?: string) => void;
}

const MODE_OPTIONS: Array<{ key: QuantityUpdateMode; label: string }> = [
  { key: "add", label: "Add stock" },
  { key: "reduce", label: "Reduce stock" },
  { key: "set", label: "Set quantity" },
];

function getDefaultReasonForMode(mode: QuantityUpdateMode): StockMovementReason {
  if (mode === "add") return "Restocked";
  if (mode === "reduce") return "Dispensed";

  return "Physical count adjustment";
}

function getAmountLabel(mode: QuantityUpdateMode, unitPlural: string): string {
  if (mode === "add") return `Quantity to add (${unitPlural})`;
  if (mode === "reduce") return `Quantity to reduce (${unitPlural})`;

  return `Corrected available quantity (${unitPlural})`;
}

function formatAdjustmentSummary(
  mode: QuantityUpdateMode,
  amount: number,
  currentQuantity: number,
): string {
  if (mode === "add") return `+${amount}`;
  if (mode === "reduce") return `-${amount}`;
  const diff = amount - currentQuantity;
  if (diff > 0) return `+${diff} (set to ${amount})`;
  if (diff < 0) return `${diff} (set to ${amount})`;

  return "No change";
}

export function StockQuantityModal({ item, onClose, onConfirm }: StockQuantityModalProps) {
  const [mode, setMode] = useState<QuantityUpdateMode>("add");
  const [amountInput, setAmountInput] = useState("10");
  const [reason, setReason] = useState<StockMovementReason>("Restocked");
  const [note, setNote] = useState("");
  const [hasEdited, setHasEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedAmount = amountInput.trim() === "" ? Number.NaN : Number(amountInput);
  const isValidWholeNumber = Number.isInteger(parsedAmount) && parsedAmount >= 0;

  const resultingQuantity = isValidWholeNumber
    ? calculateUpdatedQuantity(item.quantity, parsedAmount, mode)
    : null;

  const isResultValid = resultingQuantity !== null && resultingQuantity >= 0;
  const previewStatus = isResultValid
    ? getStockStatus({ quantity: resultingQuantity, minimumStock: item.minimumStock })
    : null;

  const handleModeChange = (nextMode: QuantityUpdateMode) => {
    setMode(nextMode);
    setReason(getDefaultReasonForMode(nextMode));
    setHasEdited(true);
    setError(null);
    setAmountInput(nextMode === "set" ? String(item.quantity) : "10");
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (!amountInput.trim() || !isValidWholeNumber) {
      setError("Please enter a valid quantity.");
      return;
    }

    if ((mode === "add" || mode === "reduce") && parsedAmount === 0) {
      setError("Please enter an amount greater than zero.");
      return;
    }

    if (!isResultValid || resultingQuantity === null) {
      setError(
        `Available stock cannot be negative. Maximum reducible quantity is ${item.quantity}.`,
      );
      return;
    }

    if (resultingQuantity === item.quantity) {
      setError("Stock quantity is already at this value.");
      return;
    }

    onConfirm(item.id, resultingQuantity, reason, note.trim() || undefined);
  };

  const pluralUnits = pluralizeUnit(2, item.unit);

  return (
    <Modal
      eyebrow={`Update stock · ${item.code}`}
      title={item.name}
      description={`Current available stock: ${item.quantity} ${pluralizeUnit(item.quantity, item.unit)} (minimum ${item.minimumStock}).`}
      hasUnsavedChanges={hasEdited && resultingQuantity !== item.quantity}
      onClose={onClose}
    >
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label>Adjustment method</label>
            <div
              className="segmented segmented--full"
              role="group"
              aria-label="Quantity update mode"
            >
              {MODE_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={mode === option.key ? "is-active" : ""}
                  aria-pressed={mode === option.key}
                  onClick={() => handleModeChange(option.key)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="modal-form-grid">
            <div className="field">
              <label htmlFor="stock-amount">{getAmountLabel(mode, pluralUnits)}</label>
              <input
                id="stock-amount"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={amountInput}
                onChange={(event) => {
                  setAmountInput(event.target.value);
                  setHasEdited(true);
                  setError(null);
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "stock-amount-error" : undefined}
              />
              {error && (
                <span className="field-error" id="stock-amount-error" role="alert">
                  {error}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="stock-reason">Movement reason</label>
              <select
                id="stock-reason"
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value as StockMovementReason);
                  setHasEdited(true);
                }}
              >
                {STOCK_MOVEMENT_REASONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="stock-note">Short note (optional)</label>
            <input
              id="stock-note"
              type="text"
              maxLength={120}
              value={note}
              placeholder="e.g., Morning immunization clinic or MHO delivery"
              onChange={(event) => {
                setNote(event.target.value);
                setHasEdited(true);
              }}
            />
          </div>

          <div className="qty-preview qty-preview--three" aria-live="polite">
            <div>
              <span>Current</span>
              <strong className="number">
                {item.quantity} {pluralizeUnit(item.quantity, item.unit)}
              </strong>
            </div>
            <div>
              <span>Adjustment</span>
              <strong className="number">
                {isValidWholeNumber
                  ? formatAdjustmentSummary(mode, parsedAmount, item.quantity)
                  : "—"}
              </strong>
            </div>
            <div>
              <span>Resulting stock</span>
              {isResultValid && resultingQuantity !== null ? (
                <div className="qty-preview__result">
                  <strong className="number">
                    {resultingQuantity} {pluralizeUnit(resultingQuantity, item.unit)}
                  </strong>
                  {previewStatus && (
                    <StatusBadge tone={getStockStatusTone(previewStatus)}>
                      {STOCK_STATUS_LABELS[previewStatus]}
                    </StatusBadge>
                  )}
                </div>
              ) : (
                <strong className="qty-preview__invalid">Invalid (negative)</strong>
              )}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="button button--secondary" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="button button--primary">
              Confirm quantity update
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
