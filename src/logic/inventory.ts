import type { BadgeTone, InventoryCategory, InventoryItem, StockStatus } from "../types";

export type QuantityUpdateMode = "add" | "reduce" | "set";

export interface InventorySummary {
  total: number;
  sufficient: number;
  low: number;
  out: number;
}

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  sufficient: "Sufficient stock",
  low: "Low stock",
  out: "Out of stock",
};

// Out-of-stock takes precedence over low-stock even when minimumStock is 0.
export function getStockStatus(
  item: Pick<InventoryItem, "quantity" | "minimumStock">,
): StockStatus {
  if (item.quantity === 0) return "out";
  if (item.quantity <= item.minimumStock) return "low";

  return "sufficient";
}

export function getStockStatusTone(status: StockStatus): BadgeTone {
  if (status === "out") return "critical";
  if (status === "low") return "warning";

  return "success";
}

// Visual fill percentage relative to twice the minimum level for quick scanning.
export function getStockBarPercent(item: Pick<InventoryItem, "quantity" | "minimumStock">): number {
  if (item.quantity <= 0) return 0;
  const referenceMax = Math.max(item.minimumStock * 2, 20);
  return Math.min(100, Math.max(8, Math.round((item.quantity / referenceMax) * 100)));
}

export function getInventorySummary(items: InventoryItem[]): InventorySummary {
  let sufficient = 0;
  let low = 0;
  let out = 0;

  for (const item of items) {
    const status = getStockStatus(item);
    if (status === "out") out++;
    else if (status === "low") low++;
    else sufficient++;
  }

  return {
    total: items.length,
    sufficient,
    low,
    out,
  };
}

export function calculateUpdatedQuantity(
  currentQuantity: number,
  amount: number,
  mode: QuantityUpdateMode,
): number {
  if (mode === "add") return currentQuantity + amount;
  if (mode === "reduce") return currentQuantity - amount;

  return amount;
}

export function validateInventoryForm(
  fields: { name: string; quantity: string; minimum: string },
  existingItems: InventoryItem[],
  editingId?: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedName = fields.name.trim();
  const parsedQuantity = Number(fields.quantity);
  const parsedMinimum = Number(fields.minimum);

  if (!trimmedName) {
    errors.name = "Please enter a medical supply name.";
  } else {
    const isDuplicate = existingItems.some(
      (item) => item.id !== editingId && item.name.toLowerCase() === trimmedName.toLowerCase(),
    );
    if (isDuplicate) {
      errors.name = "A medical supply with this name already exists.";
    }
  }

  if (!fields.quantity.trim() || !Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
    errors.quantity =
      parsedQuantity < 0 ? "Available stock cannot be negative." : "Please enter a valid quantity.";
  }

  if (!fields.minimum.trim() || !Number.isInteger(parsedMinimum) || parsedMinimum < 0) {
    errors.minimum = "Please enter a valid whole number of zero or more.";
  }

  return errors;
}

export function generateNextItemCode(items: InventoryItem[], category: InventoryCategory): string {
  const prefix = getCategoryPrefix(category);
  let highestNumber = 0;

  for (const item of items) {
    if (!item.code.startsWith(`${prefix}-`)) continue;
    const numericPart = Number.parseInt(item.code.split("-")[1] ?? "0", 10);
    if (Number.isFinite(numericPart) && numericPart > highestNumber) {
      highestNumber = numericPart;
    }
  }

  return `${prefix}-${String(highestNumber + 1).padStart(3, "0")}`;
}

function getCategoryPrefix(category: InventoryCategory): string {
  if (category === "Medicine") return "MED";
  if (category === "Vaccine") return "VAC";

  return "SUP";
}

export function pluralizeUnit(quantity: number, unit: string): string {
  const normalized = unit.toLowerCase();
  if (quantity === 1) return normalized;
  if (normalized.endsWith("x") || normalized.endsWith("s")) return `${normalized}es`;

  return `${normalized}s`;
}
