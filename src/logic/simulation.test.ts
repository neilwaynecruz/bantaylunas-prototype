import { describe, expect, it } from "vitest";
import { getStockStatus } from "./inventory";
import { getScenarioStockQuantity } from "./simulation";

describe("presentation stock scenarios", () => {
  it("never reduces stock when replenishing", () => {
    expect(getScenarioStockQuantity({ quantity: 480, minimumStock: 100 }, "replenish")).toBe(530);
    expect(getScenarioStockQuantity({ quantity: 0, minimumStock: 100 }, "replenish")).toBe(150);
    expect(getScenarioStockQuantity({ quantity: 7, minimumStock: 10 }, "replenish")).toBe(35);
  });

  it("produces a low-stock quantity, except when the minimum is 0", () => {
    const item = { quantity: 50, minimumStock: 10 };
    const lowQuantity = getScenarioStockQuantity(item, "low");

    expect(lowQuantity).toBe(7);
    expect(getStockStatus({ ...item, quantity: lowQuantity ?? 0 })).toBe("low");
    expect(getScenarioStockQuantity({ quantity: 5, minimumStock: 1 }, "low")).toBe(1);
    expect(getScenarioStockQuantity({ quantity: 5, minimumStock: 0 }, "low")).toBeNull();
  });

  it("sets out-of-stock to zero", () => {
    expect(getScenarioStockQuantity({ quantity: 12, minimumStock: 0 }, "out")).toBe(0);
  });
});
