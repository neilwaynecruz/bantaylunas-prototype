import { describe, expect, it } from "vitest";
import type { InventoryItem, TemperatureRecord } from "../types";
import { buildInventoryCsv, buildTemperatureCsv, escapeCsvCell } from "./export";

describe("CSV report export utilities", () => {
  it("escapes quotes, commas, and spreadsheet formulas while keeping negative numbers intact", () => {
    expect(escapeCsvCell("Normal text")).toBe("Normal text");
    expect(escapeCsvCell("Door seal, checked")).toBe('"Door seal, checked"');
    expect(escapeCsvCell('Said "ok"')).toBe('"Said ""ok"""');
    expect(escapeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell("-1.5")).toBe("-1.5");
  });

  it("builds a temperature CSV including manual notes", () => {
    const records: TemperatureRecord[] = [
      {
        id: "t-1",
        timestamp: "2026-12-03T10:00:00+08:00",
        temperature: 4.9,
        status: "within",
        source: "Manual reading",
        note: "Checked dial thermometer, stable",
      },
    ];

    const csv = buildTemperatureCsv(records);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Date & Time (PHT),Temperature (°C),Status,Source,Notes");
    expect(lines[1]).toContain("4.9,Within range,Manual reading");
    expect(lines[1]).toContain('"Checked dial thermometer, stable"');
  });

  it("builds an inventory CSV with calculated stock status labels", () => {
    const items: InventoryItem[] = [
      {
        id: "supply-1",
        code: "VAC-003",
        name: "Pentavalent Vaccine",
        category: "Vaccine",
        unit: "Vial",
        quantity: 8,
        minimumStock: 10,
        updatedAt: "2026-12-03T10:00:00+08:00",
      },
    ];

    const csv = buildInventoryCsv(items);
    expect(csv).toContain("VAC-003,Pentavalent Vaccine,Vaccine,8,Vial,10,Low stock");
  });
});
