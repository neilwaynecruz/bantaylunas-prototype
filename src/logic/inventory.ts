import type {
  BadgeTone,
  InventoryCategory,
  InventoryItem,
  InventorySortBy,
  StockMovementReason,
  StockStatus,
} from "../types";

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

// A blank query matches every item.
export function matchesSupplySearch(
  item: Pick<InventoryItem, "name" | "code" | "category">,
  query: string,
): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  return [item.name, item.code, item.category].some((field) =>
    field.toLowerCase().includes(normalizedQuery),
  );
}

// Quantity sorts fall back to name order so equal quantities stay in a stable order.
export function sortInventoryItems(
  items: InventoryItem[],
  sortBy: InventorySortBy,
): InventoryItem[] {
  return [...items].sort((a, b) => {
    if (sortBy === "name-asc") return a.name.localeCompare(b.name);
    if (sortBy === "name-desc") return b.name.localeCompare(a.name);
    if (sortBy === "qty-asc") return a.quantity - b.quantity || a.name.localeCompare(b.name);

    return b.quantity - a.quantity || a.name.localeCompare(b.name);
  });
}

// Number("") is 0, so a blank field has to be turned into NaN explicitly.
export function parseQuantityInput(input: string): number {
  return input.trim() === "" ? Number.NaN : Number(input);
}

export function isValidQuantity(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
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

// Resulting stock for a live preview, or null when the amount is invalid or stock would go negative.
export function previewQuantityUpdate(
  currentQuantity: number,
  amount: number,
  mode: QuantityUpdateMode,
): number | null {
  if (!isValidQuantity(amount)) return null;

  const quantity = calculateUpdatedQuantity(currentQuantity, amount, mode);
  return quantity >= 0 ? quantity : null;
}

// Returns an error message, or null when the update can be saved.
export function validateQuantityUpdate(
  currentQuantity: number,
  amount: number,
  mode: QuantityUpdateMode,
): string | null {
  if (!isValidQuantity(amount)) return "Enter a valid quantity.";
  if (mode !== "set" && amount === 0) return "Enter an amount greater than 0.";

  const quantity = calculateUpdatedQuantity(currentQuantity, amount, mode);
  if (quantity < 0) return `Stock cannot be negative. You can reduce by up to ${currentQuantity}.`;
  if (quantity === currentQuantity) return "Quantity is already at this value.";

  return null;
}

export function getMovementReasonForMode(mode: QuantityUpdateMode): StockMovementReason {
  if (mode === "add") return "Restocked";
  if (mode === "reduce") return "Dispensed";

  return "Physical count adjustment";
}

export function validateInventoryForm(
  fields: { name: string; quantity: string; minimum: string },
  existingItems: InventoryItem[],
  editingId?: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedName = fields.name.trim();
  const quantity = parseQuantityInput(fields.quantity);
  const minimum = parseQuantityInput(fields.minimum);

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

  if (quantity < 0) {
    errors.quantity = "Available stock cannot be negative.";
  } else if (!isValidQuantity(quantity)) {
    errors.quantity = "Please enter a valid quantity.";
  }

  if (!isValidQuantity(minimum)) {
    errors.minimum = "Please enter a valid whole number of zero or more.";
  }

  return errors;
}

// Adds " (2)", " (3)", ... so a reused name never trips the duplicate-name check.
export function getUnusedSupplyName(
  baseName: string,
  items: Pick<InventoryItem, "name">[],
): string {
  const usedNames = new Set(items.map((item) => item.name.toLowerCase()));
  let candidate = baseName;
  for (let suffix = 2; usedNames.has(candidate.toLowerCase()); suffix++) {
    candidate = `${baseName} (${suffix})`;
  }
  return candidate;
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
