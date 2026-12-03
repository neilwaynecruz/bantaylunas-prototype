import { describe, expect, it } from "vitest";
import type { InventoryItem } from "../types";
import {
  calculateUpdatedQuantity,
  generateNextItemCode,
  getInventorySummary,
  getStockStatus,
  getUnusedSupplyName,
  matchesSupplySearch,
  parseQuantityInput,
  pluralizeUnit,
  previewQuantityUpdate,
  sortInventoryItems,
  validateInventoryForm,
  validateQuantityUpdate,
} from "./inventory";

const SAMPLE_ITEMS: InventoryItem[] = [
  {
    id: "supply-1",
    code: "MED-001",
    name: "Paracetamol 500 mg Tablets",
    category: "Medicine",
    unit: "Tablet",
    quantity: 200,
    minimumStock: 100,
    updatedAt: "2026-12-03T10:00:00+08:00",
  },
  {
    id: "supply-2",
    code: "VAC-003",
    name: "Pentavalent Vaccine",
    category: "Vaccine",
    unit: "Vial",
    quantity: 8,
    minimumStock: 10,
    updatedAt: "2026-12-03T10:00:00+08:00",
  },
  {
    id: "supply-3",
    code: "SUP-002",
    name: "Examination Gloves",
    category: "Medical Supply",
    unit: "Box",
    quantity: 0,
    minimumStock: 5,
    updatedAt: "2026-12-03T10:00:00+08:00",
  },
];

describe("inventory management logic", () => {
  it("classifies out-of-stock, low-stock, and sufficient quantities", () => {
    expect(getStockStatus({ quantity: 0, minimumStock: 0 })).toBe("out");
    expect(getStockStatus({ quantity: 0, minimumStock: 10 })).toBe("out");
    expect(getStockStatus({ quantity: 10, minimumStock: 10 })).toBe("low");
    expect(getStockStatus({ quantity: 8, minimumStock: 10 })).toBe("low");
    expect(getStockStatus({ quantity: 11, minimumStock: 10 })).toBe("sufficient");
  });

  it("summarizes inventory counts accurately", () => {
    expect(getInventorySummary(SAMPLE_ITEMS)).toEqual({
      total: 3,
      sufficient: 1,
      low: 1,
      out: 1,
    });
  });

  it("calculates add, reduce, and set stock updates", () => {
    expect(calculateUpdatedQuantity(20, 15, "add")).toBe(35);
    expect(calculateUpdatedQuantity(20, 8, "reduce")).toBe(12);
    expect(calculateUpdatedQuantity(20, 50, "set")).toBe(50);
  });

  it("validates stock adjustments before they are saved", () => {
    expect(validateQuantityUpdate(20, parseQuantityInput(""), "add")).toContain("valid quantity");
    expect(validateQuantityUpdate(20, 2.5, "add")).toContain("valid quantity");
    expect(validateQuantityUpdate(20, 0, "reduce")).toContain("greater than 0");
    expect(validateQuantityUpdate(20, 25, "reduce")).toContain("cannot be negative");
    expect(validateQuantityUpdate(20, 20, "set")).toContain("already at this value");
    expect(validateQuantityUpdate(20, 0, "set")).toBeNull();
    expect(validateQuantityUpdate(20, 5, "add")).toBeNull();
  });

  it("previews the resulting stock only when the adjustment is possible", () => {
    expect(previewQuantityUpdate(20, 5, "reduce")).toBe(15);
    expect(previewQuantityUpdate(20, 25, "reduce")).toBeNull();
    expect(previewQuantityUpdate(20, Number.NaN, "add")).toBeNull();
  });

  it("rejects duplicate names and negative numbers during validation", () => {
    const errors = validateInventoryForm(
      { name: "paracetamol 500 mg tablets", quantity: "-5", minimum: "10.5" },
      SAMPLE_ITEMS,
    );

    expect(errors.name).toContain("already exists");
    expect(errors.quantity).toContain("negative");
    expect(errors.minimum).toContain("whole number");

    const blankErrors = validateInventoryForm({ name: "Gauze", quantity: " ", minimum: "" }, []);
    expect(blankErrors.quantity).toContain("valid quantity");
    expect(blankErrors.minimum).toContain("whole number");
  });

  it("allows saving the same name when editing an existing record", () => {
    const errors = validateInventoryForm(
      { name: "Paracetamol 500 mg Tablets", quantity: "180", minimum: "100" },
      SAMPLE_ITEMS,
      "supply-1",
    );
    expect(Object.keys(errors)).toHaveLength(0);
  });

  it("generates sequential item codes per category and pluralizes units", () => {
    expect(generateNextItemCode(SAMPLE_ITEMS, "Medicine")).toBe("MED-002");
    expect(generateNextItemCode(SAMPLE_ITEMS, "Vaccine")).toBe("VAC-004");
    expect(generateNextItemCode(SAMPLE_ITEMS, "Medical Supply")).toBe("SUP-003");

    expect(pluralizeUnit(1, "Box")).toBe("box");
    expect(pluralizeUnit(4, "Box")).toBe("boxes");
    expect(pluralizeUnit(2, "Vial")).toBe("vials");
  });

  it("matches supply searches on name, code, or category, ignoring case and spaces", () => {
    const item = { name: "Paracetamol 500mg", code: "MED-001", category: "Medicine" as const };

    expect(matchesSupplySearch(item, "")).toBe(true);
    expect(matchesSupplySearch(item, "  PARA ")).toBe(true);
    expect(matchesSupplySearch(item, "med-0")).toBe(true);
    expect(matchesSupplySearch(item, "medicine")).toBe(true);
    expect(matchesSupplySearch(item, "vaccine")).toBe(false);
  });

  it("sorts supplies by name or quantity, breaking quantity ties by name", () => {
    const items = [
      { ...SAMPLE_ITEMS[0], name: "Bravo", quantity: 5 },
      { ...SAMPLE_ITEMS[0], name: "Alpha", quantity: 5 },
      { ...SAMPLE_ITEMS[0], name: "Charlie", quantity: 1 },
    ];
    const names = (sortBy: Parameters<typeof sortInventoryItems>[1]) =>
      sortInventoryItems(items, sortBy).map((item) => item.name);

    expect(names("name-asc")).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(names("name-desc")).toEqual(["Charlie", "Bravo", "Alpha"]);
    expect(names("qty-asc")).toEqual(["Charlie", "Alpha", "Bravo"]);
    expect(names("qty-desc")).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(items.map((item) => item.name)).toEqual(["Bravo", "Alpha", "Charlie"]);
  });

  it("suggests a supply name that is not already taken", () => {
    const base = "Dextrose 5% IV Fluid";

    expect(getUnusedSupplyName(base, [])).toBe(base);
    expect(getUnusedSupplyName(base, [{ name: "dextrose 5% iv fluid" }])).toBe(`${base} (2)`);
    expect(getUnusedSupplyName(base, [{ name: base }, { name: `${base} (2)` }])).toBe(
      `${base} (3)`,
    );
  });
});
