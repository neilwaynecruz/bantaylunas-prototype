import { useState, type FormEvent } from "react";
import { STOCK_MOVEMENT_REASONS } from "../../constants/monitoring";
import {
  calculateUpdatedQuantity,
  getMovementReasonForMode,
  getStockStatus,
  getStockStatusTone,
  isValidQuantity,
  parseQuantityInput,
  pluralizeUnit,
  previewQuantityUpdate,
  STOCK_STATUS_LABELS,
  validateQuantityUpdate,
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

const AMOUNT_LABELS: Record<QuantityUpdateMode, string> = {
  add: "Quantity to add",
  reduce: "Quantity to reduce",
  set: "New quantity",
};

const stockNumberFormat = new Intl.NumberFormat("en-PH");

function formatAdjustment(change: number | null): string {
  if (change === null) return "—";
  if (change === 0) return "No change";
  const sign = change > 0 ? "+" : "−";
  return sign + stockNumberFormat.format(Math.abs(change));
}

export function StockQuantityModal({ item, onClose, onConfirm }: StockQuantityModalProps) {
  const [mode, setMode] = useState<QuantityUpdateMode>("add");
  const [amountInput, setAmountInput] = useState("10");
  const [reason, setReason] = useState<StockMovementReason>("Restocked");
  const [note, setNote] = useState("");
  const [hasEdited, setHasEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedAmount = parseQuantityInput(amountInput);
  const isValidAmount = isValidQuantity(parsedAmount);
  const resultingQuantity = previewQuantityUpdate(item.quantity, parsedAmount, mode);
  const change = resultingQuantity === null ? null : resultingQuantity - item.quantity;
  const previewStatus =
    resultingQuantity !== null
      ? getStockStatus({ quantity: resultingQuantity, minimumStock: item.minimumStock })
      : null;

  const handleModeChange = (nextMode: QuantityUpdateMode) => {
    setMode(nextMode);
    setReason(getMovementReasonForMode(nextMode));
    setHasEdited(true);
    setError(null);
    setAmountInput(nextMode === "set" ? String(item.quantity) : "10");
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const quantityError = validateQuantityUpdate(item.quantity, parsedAmount, mode);
    if (quantityError) {
      setError(quantityError);
      return;
    }

    const newQuantity = calculateUpdatedQuantity(item.quantity, parsedAmount, mode);
    onConfirm(item.id, newQuantity, reason, note.trim() || undefined);
  };

  const pluralUnits = pluralizeUnit(2, item.unit);

  return (
    <Modal
      className="stock-quantity-modal"
      eyebrow={`Update stock · ${item.code}`}
      title={item.name}
      hasUnsavedChanges={hasEdited && resultingQuantity !== item.quantity}
      onClose={onClose}
    >
      {(requestClose) => (
        <form className="modal-form stock-quantity-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <span className="stock-quantity-form__label" id="stock-method">
              Adjustment method
            </span>
            <div className="segmented segmented--full" role="group" aria-labelledby="stock-method">
              {MODE_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={mode === option.key ? "is-active" : ""}
                  aria-pressed={mode === option.key}
                  onClick={() => {
                    if (mode !== option.key) handleModeChange(option.key);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="stock-quantity-form__fields">
            <div className="field">
              <label htmlFor="stock-amount">{AMOUNT_LABELS[mode]}</label>
              <div className="stock-quantity-form__amount">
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
                  aria-describedby={error ? "stock-unit stock-amount-error" : "stock-unit"}
                />
                <span id="stock-unit">{pluralUnits}</span>
              </div>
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
                    {option === "Physical count adjustment" ? "Physical count" : option}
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
              placeholder="e.g., Restocked from the health office"
              onChange={(event) => {
                setNote(event.target.value);
                setHasEdited(true);
              }}
            />
          </div>

          <section className="stock-preview" aria-labelledby="stock-preview-title">
            <h3 id="stock-preview-title">Stock preview</h3>
            <div aria-live="polite">
              <dl className="stock-preview__figures">
                <div>
                  <dt>Current</dt>
                  <dd className="number">{stockNumberFormat.format(item.quantity)}</dd>
                </div>
                <div>
                  <dt>Change</dt>
                  <dd className="number">{formatAdjustment(change)}</dd>
                </div>
                <div>
                  <dt>New stock</dt>
                  <dd className="number">
                    {resultingQuantity === null ? "—" : stockNumberFormat.format(resultingQuantity)}
                  </dd>
                </div>
              </dl>
              <div className="stock-preview__meta">
                <span>
                  Minimum stock: {stockNumberFormat.format(item.minimumStock)}{" "}
                  {pluralizeUnit(item.minimumStock, item.unit)}
                </span>
                {previewStatus && (
                  <StatusBadge tone={getStockStatusTone(previewStatus)}>
                    {STOCK_STATUS_LABELS[previewStatus]}
                  </StatusBadge>
                )}
                {resultingQuantity === null && !error && (
                  <span className="stock-preview__message">
                    {isValidAmount ? "Reduction exceeds current stock." : "Enter a whole quantity."}
                  </span>
                )}
              </div>
            </div>
          </section>

          <div className="modal-actions">
            <button type="button" className="button button--secondary" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="button button--primary">
              Confirm stock update
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
