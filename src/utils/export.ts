import { getStockStatus, STOCK_STATUS_LABELS } from "../logic/inventory";
import { TEMPERATURE_STATUS_LABELS } from "../logic/temperature";
import type { InventoryItem, TemperatureRecord } from "../types";
import { formatDateTime, formatReadingDateTime } from "./formatters";

// Guard text cells against accidental spreadsheet formula execution while keeping normal numbers intact.
export function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(raw) && !/^-?\d+(\.\d+)?$/.test(raw);
  const safeValue = needsFormulaGuard ? `'${raw}` : raw;

  if (/[",\n\r]/.test(safeValue)) {
    return `"${safeValue.replace(/"/g, '""')}"`;
  }

  return safeValue;
}

export function buildTemperatureCsv(records: TemperatureRecord[]): string {
  const headers = ["Date & Time (PHT)", "Temperature (°C)", "Status", "Source", "Notes"];
  const rows = records.map((record) => [
    formatReadingDateTime(record.timestamp),
    record.temperature.toFixed(1),
    TEMPERATURE_STATUS_LABELS[record.status],
    record.source,
    record.note ?? "",
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

export function buildInventoryCsv(items: InventoryItem[]): string {
  const headers = [
    "Item Code",
    "Supply Name",
    "Category",
    "Available Quantity",
    "Unit",
    "Minimum Stock",
    "Stock Condition",
    "Last Updated (PHT)",
  ];

  const rows = items.map((item) => {
    const status = getStockStatus(item);
    return [
      item.code,
      item.name,
      item.category,
      item.quantity,
      item.unit,
      item.minimumStock,
      STOCK_STATUS_LABELS[status],
      formatDateTime(item.updatedAt),
    ];
  });

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

// Prepends a UTF-8 BOM so Microsoft Excel displays symbols like °C cleanly on Windows.
export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([`\uFEFF${csvContent}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
