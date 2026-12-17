import { STORAGE_UNIT_NAME, MISSED_READING_LIMIT } from "../constants/monitoring";
import type {
  AlertFamily,
  AlertRecord,
  AlertType,
  AppData,
  BadgeTone,
  InventoryItem,
  TemperatureRecord,
} from "../types";
import { formatElapsed } from "../utils/formatters";
import { getStockStatus, pluralizeUnit } from "./inventory";
import { getElapsedSeconds, getLatestSensorReading, isReadingOutdated } from "./temperature";

export type AlertDescriptor = Omit<
  AlertRecord,
  "id" | "startedAt" | "resolvedAt" | "acknowledgedAt" | "reviewNote"
>;

const TEMPERATURE_ALERT_TEXT = {
  above: {
    type: "temperature-high",
    title: "High-temperature warning",
    verb: "reached",
    limitName: "upper limit",
  },
  below: {
    type: "temperature-low",
    title: "Low-temperature warning",
    verb: "dropped to",
    limitName: "lower limit",
  },
} as const;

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

function buildTemperatureAlertDescriptor(
  reading: TemperatureRecord,
  monitoring: AppData["monitoring"],
): AlertDescriptor | null {
  if (reading.status === "within") return null;

  const text = TEMPERATURE_ALERT_TEXT[reading.status];
  const limit = reading.status === "above" ? monitoring.max : monitoring.min;
  const value = `${reading.temperature.toFixed(1)}°C`;
  const sourceTag = reading.source === "Manual reading" ? " (manual backup reading)" : "";

  return {
    key: `${text.type}:storage`,
    type: text.type,
    title: text.title,
    message: `${STORAGE_UNIT_NAME} ${text.verb} ${value}${sourceTag}, ${reading.status} the set ${text.limitName} of ${limit}°C. Check the storage unit.`,
    related: `${STORAGE_UNIT_NAME} · ${value} · set ${text.limitName} ${limit}°C`,
    relatedTarget: STORAGE_UNIT_NAME,
    recordedValue: value,
    guidance: "Check the storage temperature and follow established storage procedures.",
  };
}

function buildOutdatedAlertDescriptor(
  latestSensor: TemperatureRecord | undefined,
  currentTime: string,
): AlertDescriptor {
  let related = `${STORAGE_UNIT_NAME} · no successful sensor reading`;
  let recordedValue = "Unavailable";

  if (latestSensor) {
    const age = formatElapsed(getElapsedSeconds(latestSensor.timestamp, currentTime));
    const value = `${latestSensor.temperature.toFixed(1)}°C`;
    related = `${STORAGE_UNIT_NAME} · last sensor reading ${value} (${age})`;
    recordedValue = `${value} (outdated)`;
  }

  return {
    key: "reading-outdated:storage",
    type: "reading-outdated",
    title: "Temperature reading unavailable",
    message:
      "The sensor has missed the last three expected reading intervals. Use temporary manual backup recording as appropriate.",
    related,
    relatedTarget: STORAGE_UNIT_NAME,
    recordedValue,
    guidance: "Check device connectivity. Use temporary manual temperature recording if required.",
  };
}

export function evaluateActiveAlerts(data: AppData): AlertDescriptor[] {
  const expected: AlertDescriptor[] = [];
  const latestReading = data.temperatures[data.temperatures.length - 1];
  const latestSensor = getLatestSensorReading(data.temperatures);
  const isSensorOutdated = isReadingOutdated(
    latestSensor?.timestamp,
    data.currentDemoTime,
    data.monitoring.intervalSeconds * MISSED_READING_LIMIT,
  );

  // The latest reading (sensor or manual) decides temperature warnings even when it is
  // outdated: losing monitoring is not evidence that the temperature returned to normal.
  if (latestReading) {
    const temperatureAlert = buildTemperatureAlertDescriptor(latestReading, data.monitoring);
    if (temperatureAlert) expected.push(temperatureAlert);
  }

  // Based on the last sensor reading only, so a manual backup entry never hides an outage.
  // A device marked online that has stopped sending readings is also an outage.
  if (isSensorOutdated) {
    expected.push(buildOutdatedAlertDescriptor(latestSensor, data.currentDemoTime));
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
  const expectedByKey = new Map(expected.map((descriptor) => [descriptor.key, descriptor]));
  const ongoingKeys = new Set<string>();

  const alerts = data.alerts.map((alert) => {
    if (alert.resolvedAt !== null) return alert;

    const descriptor = expectedByKey.get(alert.key);
    if (!descriptor) return { ...alert, resolvedAt: eventTime };

    ongoingKeys.add(alert.key);
    return { ...alert, ...descriptor };
  });

  let nextSeq = data.nextAlertSeq;
  for (const descriptor of expected) {
    if (ongoingKeys.has(descriptor.key)) continue;

    alerts.push({
      ...descriptor,
      id: `ALT-${String(nextSeq++).padStart(3, "0")}`,
      startedAt: eventTime,
      resolvedAt: null,
      acknowledgedAt: null,
    });
  }

  return { ...data, alerts, nextAlertSeq: nextSeq };
}
