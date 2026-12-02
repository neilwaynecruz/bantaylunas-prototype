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
import { getElapsedSeconds, getLatestSensorReading, isReadingOutdated } from "./temperature";

export type AlertDescriptor = Omit<
  AlertRecord,
  "id" | "startedAt" | "resolvedAt" | "acknowledgedAt" | "reviewNote"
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
  const latestAny = data.temperatures[data.temperatures.length - 1];
  const latestSensor = getLatestSensorReading(data.temperatures);
  const sensorOutdated = isReadingOutdated(
    data.deviceOnline,
    latestSensor?.timestamp,
    data.currentDemoTime,
  );

  // Use the latest reading for temperature warnings when either the sensor is active
  // OR staff logged a manual backup reading during an outage.
  const canEvaluateTemperature =
    Boolean(latestAny) &&
    ((data.deviceOnline && !sensorOutdated) || latestAny?.source === "Manual reading");

  if (canEvaluateTemperature && latestAny) {
    const sourceTag = latestAny.source === "Manual reading" ? " (manual backup reading)" : "";

    if (latestAny.status === "above") {
      expected.push({
        key: "temperature-high:storage",
        type: "temperature-high",
        title: "High-temperature warning",
        message: `${STORAGE_UNIT_NAME} reached ${latestAny.temperature.toFixed(1)}°C${sourceTag}, above the set upper limit of ${TEMPERATURE_LIMITS.max}°C. Check the storage unit.`,
        related: `${STORAGE_UNIT_NAME} · ${latestAny.temperature.toFixed(1)}°C · set upper limit ${TEMPERATURE_LIMITS.max}°C`,
        relatedTarget: STORAGE_UNIT_NAME,
        recordedValue: `${latestAny.temperature.toFixed(1)}°C`,
        guidance: "Check the storage temperature and follow established storage procedures.",
      });
    } else if (latestAny.status === "below") {
      expected.push({
        key: "temperature-low:storage",
        type: "temperature-low",
        title: "Low-temperature warning",
        message: `${STORAGE_UNIT_NAME} dropped to ${latestAny.temperature.toFixed(1)}°C${sourceTag}, below the set lower limit of ${TEMPERATURE_LIMITS.min}°C. Check the storage unit.`,
        related: `${STORAGE_UNIT_NAME} · ${latestAny.temperature.toFixed(1)}°C · set lower limit ${TEMPERATURE_LIMITS.min}°C`,
        relatedTarget: STORAGE_UNIT_NAME,
        recordedValue: `${latestAny.temperature.toFixed(1)}°C`,
        guidance: "Check the storage temperature and follow established storage procedures.",
      });
    }
  }

  // Connectivity alerts always inspect the last IoT sensor reading so manual backups
  // do not falsely make an offline sensor appear online.
  if (!data.deviceOnline && sensorOutdated) {
    const elapsedSeconds = latestSensor
      ? getElapsedSeconds(latestSensor.timestamp, data.currentDemoTime)
      : 0;
    const elapsedMinutes = Math.floor(elapsedSeconds / 60);
    expected.push({
      key: "reading-outdated:storage",
      type: "reading-outdated",
      title: "Temperature reading unavailable",
      message:
        "No new temperature reading has been received within the configured monitoring interval. Use temporary manual backup recording as appropriate.",
      related: latestSensor
        ? `${STORAGE_UNIT_NAME} · last sensor reading ${latestSensor.temperature.toFixed(1)}°C (${elapsedMinutes} min ago)`
        : `${STORAGE_UNIT_NAME} · no successful sensor reading`,
      relatedTarget: STORAGE_UNIT_NAME,
      recordedValue: latestSensor
        ? `${latestSensor.temperature.toFixed(1)}°C (outdated)`
        : "Unavailable",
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
