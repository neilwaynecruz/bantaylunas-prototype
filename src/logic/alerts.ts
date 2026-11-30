import { STORAGE_UNIT_NAME, TEMPERATURE_LIMITS } from "../constants/monitoring";
import type {
  AlertFamily,
  AlertRecord,
  AlertType,
  AppData,
  BadgeTone,
  InventoryItem,
} from "../types";
import { getStockStatus, pluralizeUnit } from "./inventory";
import { getElapsedSeconds, isReadingOutdated } from "./temperature";

export type AlertDescriptor = Omit<
  AlertRecord,
  "id" | "startedAt" | "resolvedAt" | "acknowledgedAt"
>;

export function getAlertFamily(type: AlertType): AlertFamily {
  if (type.startsWith("temperature")) return "temperature";
  if (type.startsWith("stock")) return "inventory";

  return "connectivity";
}

export function getAlertSeverity(type: AlertType): BadgeTone {
  if (type === "stock-low") return "warning";
  if (type === "reading-outdated") return "offline";

  return "critical";
}

export function getAlertPriority(type: AlertType): number {
  if (type === "reading-outdated") return 0;
  if (type === "temperature-high" || type === "temperature-low") return 1;
  if (type === "stock-out") return 2;

  return 3;
}

export function getActiveAlerts(data: AppData): AlertRecord[] {
  return data.alerts.filter((alert) => alert.resolvedAt === null);
}

export function getResolvedAlerts(data: AppData): AlertRecord[] {
  return data.alerts.filter((alert) => alert.resolvedAt !== null);
}

export function buildStockAlertDescriptor(item: InventoryItem): AlertDescriptor | null {
  const status = getStockStatus(item);
  if (status === "sufficient") return null;

  if (status === "out") {
    return {
      key: `stock-out:${item.id}`,
      type: "stock-out",
      title: "Out-of-stock warning",
      message: `${item.name} has no available stock.`,
      related: `${item.code} · 0 ${pluralizeUnit(0, item.unit)} available · minimum ${item.minimumStock}`,
      relatedTarget: item.name,
      relatedItemId: item.id,
      recordedValue: `0 ${pluralizeUnit(0, item.unit)}`,
      guidance: "Review the affected supply quantity.",
    };
  }

  const relation = item.quantity === item.minimumStock ? "at" : "below";
  const unitLabel = pluralizeUnit(item.quantity, item.unit);

  return {
    key: `stock-low:${item.id}`,
    type: "stock-low",
    title: "Low-stock warning",
    message: `${item.name} has ${item.quantity} ${unitLabel} left, ${relation} its minimum stock of ${item.minimumStock}.`,
    related: `${item.code} · ${item.quantity} ${unitLabel} available · minimum ${item.minimumStock}`,
    relatedTarget: item.name,
    relatedItemId: item.id,
    recordedValue: `${item.quantity} ${unitLabel}`,
    guidance: "Check stock quantity and plan restocking.",
  };
}

export function evaluateActiveAlerts(data: AppData): AlertDescriptor[] {
  const expected: AlertDescriptor[] = [];
  const latest = data.temperatures[data.temperatures.length - 1];
  const outdated = isReadingOutdated(data.deviceOnline, latest?.timestamp, data.currentDemoTime);

  if (data.deviceOnline && !outdated && latest) {
    if (latest.status === "above") {
      expected.push({
        key: "temperature-high:storage",
        type: "temperature-high",
        title: "High-temperature warning",
        message: `${STORAGE_UNIT_NAME} reached ${latest.temperature.toFixed(1)}°C, above the set upper limit of ${TEMPERATURE_LIMITS.max}°C. Check the storage unit.`,
        related: `${STORAGE_UNIT_NAME} · ${latest.temperature.toFixed(1)}°C · set upper limit ${TEMPERATURE_LIMITS.max}°C`,
        relatedTarget: STORAGE_UNIT_NAME,
        recordedValue: `${latest.temperature.toFixed(1)}°C`,
        guidance: "Check the storage temperature and follow established storage procedures.",
      });
    } else if (latest.status === "below") {
      expected.push({
        key: "temperature-low:storage",
        type: "temperature-low",
        title: "Low-temperature warning",
        message: `${STORAGE_UNIT_NAME} dropped to ${latest.temperature.toFixed(1)}°C, below the set lower limit of ${TEMPERATURE_LIMITS.min}°C. Check the storage unit.`,
        related: `${STORAGE_UNIT_NAME} · ${latest.temperature.toFixed(1)}°C · set lower limit ${TEMPERATURE_LIMITS.min}°C`,
        relatedTarget: STORAGE_UNIT_NAME,
        recordedValue: `${latest.temperature.toFixed(1)}°C`,
        guidance: "Check the storage temperature and follow established storage procedures.",
      });
    }
  }

  if (!data.deviceOnline && outdated) {
    const elapsedSeconds = latest ? getElapsedSeconds(latest.timestamp, data.currentDemoTime) : 0;
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);
    expected.push({
      key: "reading-outdated:storage",
      type: "reading-outdated",
      title: "Temperature reading unavailable",
      message:
        "No new temperature reading has been received within the configured monitoring interval. Use temporary manual backup recording as appropriate.",
      related: latest
        ? `${STORAGE_UNIT_NAME} · last reading ${latest.temperature.toFixed(1)}°C (${elapsedMinutes} min ago)`
        : `${STORAGE_UNIT_NAME} · no successful reading`,
      relatedTarget: STORAGE_UNIT_NAME,
      recordedValue: latest ? `${latest.temperature.toFixed(1)}°C (outdated)` : "Unavailable",
      guidance:
        "Check device connectivity. Use temporary manual temperature recording if required.",
    });
  }

  for (const item of data.inventory) {
    const stockAlert = buildStockAlertDescriptor(item);
    if (stockAlert) expected.push(stockAlert);
  }

  return expected;
}

// Reconciles active alerts with current conditions:
// - Resolves alerts whose condition returned to normal (keeping them in history)
// - Updates ongoing alerts in place to prevent duplicate active warnings
// - Creates a new alert record only when a condition newly appears
export function syncAlerts(data: AppData, eventTime: string): AppData {
  const expected = evaluateActiveAlerts(data);
  const expectedKeys = new Set(expected.map((alert) => alert.key));
  let nextSeq = data.nextAlertSeq;

  const updatedAlerts = data.alerts.map((alert) => {
    if (alert.resolvedAt === null && !expectedKeys.has(alert.key)) {
      return { ...alert, resolvedAt: eventTime };
    }
    return { ...alert };
  });

  for (const descriptor of expected) {
    const existingActive = updatedAlerts.find(
      (alert) => alert.key === descriptor.key && alert.resolvedAt === null,
    );

    if (existingActive) {
      Object.assign(existingActive, descriptor);
    } else {
      updatedAlerts.push({
        ...descriptor,
        id: `ALT-${String(nextSeq++).padStart(3, "0")}`,
        startedAt: eventTime,
        resolvedAt: null,
        acknowledgedAt: null,
      });
    }
  }

  return {
    ...data,
    alerts: updatedAlerts,
    nextAlertSeq: nextSeq,
  };
}
