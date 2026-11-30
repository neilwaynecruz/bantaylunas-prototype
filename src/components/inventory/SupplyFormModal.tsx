import { useState, type FormEvent } from "react";
import { INVENTORY_CATEGORIES, INVENTORY_UNITS } from "../../constants/monitoring";
import { generateNextItemCode, validateInventoryForm } from "../../logic/inventory";
import type { InventoryCategory, InventoryItem } from "../../types";
import { Modal } from "../Modal";

interface SupplyFormModalProps {
  mode: "add" | "edit";
  existingItem: InventoryItem | null;
  items: InventoryItem[];
  onClose: () => void;
  onSave: (item: InventoryItem, message: string) => void;
}

const FIELD_ELEMENT_IDS: Record<string, string> = {
  name: "supply-name",
  quantity: "supply-quantity",
  minimum: "supply-minimum",
};

export function SupplyFormModal({
  mode,
  existingItem,
  items,
  onClose,
  onSave,
}: SupplyFormModalProps) {
  const initialName = existingItem?.name ?? "";
  const initialCategory: InventoryCategory = existingItem?.category ?? "Medicine";
  const initialUnit = existingItem?.unit ?? "Tablet";
  const initialQuantity = String(existingItem?.quantity ?? 0);
  const initialMinimum = String(existingItem?.minimumStock ?? 10);

  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState<InventoryCategory>(initialCategory);
  const [unit, setUnit] = useState(initialUnit);
  const [quantity, setQuantity] = useState(initialQuantity);
  const [minimum, setMinimum] = useState(initialMinimum);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const hasUnsavedChanges =
    name !== initialName ||
    category !== initialCategory ||
    unit !== initialUnit ||
    quantity !== initialQuantity ||
    minimum !== initialMinimum;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const nextErrors = validateInventoryForm({ name, quantity, minimum }, items, existingItem?.id);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      const firstInvalidField = ["name", "quantity", "minimum"].find((key) => nextErrors[key]);
      if (firstInvalidField) {
        requestAnimationFrame(() =>
          document.getElementById(FIELD_ELEMENT_IDS[firstInvalidField])?.focus(),
        );
      }
      return;
    }

    const code = existingItem?.code ?? generateNextItemCode(items, category);
    const savedItem: InventoryItem = {
      id: existingItem?.id ?? `supply-${items.length + 1}-${Date.now()}`,
      code,
      name: name.trim(),
      category,
      unit,
      quantity: Number(quantity),
      minimumStock: Number(minimum),
      updatedAt: existingItem?.updatedAt ?? new Date().toISOString(),
    };

    const feedbackMessage =
      mode === "edit"
        ? "Medical supply updated successfully."
        : "Medical supply added successfully.";

    onSave(savedItem, feedbackMessage);
  };

  return (
    <Modal
      eyebrow={existingItem ? `Edit record · ${existingItem.code}` : "New inventory record"}
      title={existingItem ? "Edit medical supply" : "Add medical supply"}
      description="Maintain essential stock details for fictional demonstration records."
      hasUnsavedChanges={hasUnsavedChanges}
      onClose={onClose}
    >
      {(requestClose) => (
        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="supply-name">Medical supply name</label>
            <input
              id="supply-name"
              value={name}
              placeholder="e.g. Ibuprofen 400 mg Tablets"
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "name-error" : undefined}
            />
            {errors.name && (
              <span className="field-error" id="name-error">
                {errors.name}
              </span>
            )}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="supply-category">Category (proposed field)</label>
              <select
                id="supply-category"
                value={category}
                onChange={(event) => setCategory(event.target.value as InventoryCategory)}
              >
                {INVENTORY_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="supply-unit">Unit (proposed field)</label>
              <select
                id="supply-unit"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              >
                {INVENTORY_UNITS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="supply-quantity">Available quantity</label>
              <input
                id="supply-quantity"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                aria-invalid={Boolean(errors.quantity)}
                aria-describedby={errors.quantity ? "quantity-error" : undefined}
              />
              {errors.quantity && (
                <span className="field-error" id="quantity-error">
                  {errors.quantity}
                </span>
              )}
            </div>
            <div className="field">
              <label htmlFor="supply-minimum">Minimum stock level</label>
              <input
                id="supply-minimum"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={minimum}
                onChange={(event) => setMinimum(event.target.value)}
                aria-invalid={Boolean(errors.minimum)}
                aria-describedby={errors.minimum ? "minimum-error" : undefined}
              />
              {errors.minimum && (
                <span className="field-error" id="minimum-error">
                  {errors.minimum}
                </span>
              )}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="button button--secondary" onClick={requestClose}>
              Cancel
            </button>
            <button type="submit" className="button button--primary">
              {existingItem ? "Save changes" : "Add supply"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
