import {
  DEFAULT_SIMULATION_INTERVAL_MS,
  DEMO_ANCHOR_END,
  OUTDATED_THRESHOLD_SECONDS,
  STORAGE_UNIT_NAME,
} from "../constants/monitoring";
import { buildStockAlertDescriptor } from "../logic/alerts";
import { pluralizeUnit } from "../logic/inventory";
import { getElapsedSeconds } from "../logic/temperature";
import type { AlertRecord, AppData, InventoryItem, TemperatureRecord } from "../types";
import { toPhIso } from "../utils/formatters";
import { SEED_INVENTORY } from "./inventorySeed";
import { getSeedTemperatures } from "./temperatureSeed";

interface HistoricalStockEvent {
  code: string;
  type: "stock-low" | "stock-out";
  recordedQty: number;
  startedAt: string;
  resolvedAt: string;
}

const RESOLVED_STOCK_HISTORY: HistoricalStockEvent[] = [
  {
    code: "MED-001",
    type: "stock-low",
    recordedQty: 85,
    startedAt: "2025-01-09T10:15:00+08:00",
    resolvedAt: "2025-01-09T16:40:00+08:00",
  },
  {
    code: "SUP-003",
    type: "stock-low",
    recordedQty: 60,
    startedAt: "2025-01-10T11:20:00+08:00",
    resolvedAt: "2025-01-10T15:05:00+08:00",
  },
  {
    code: "VAC-001",
    type: "stock-low",
    recordedQty: 7,
    startedAt: "2025-01-11T09:10:00+08:00",
    resolvedAt: "2025-01-11T14:30:00+08:00",
  },
  {
    code: "MED-020",
    type: "stock-out",
    recordedQty: 0,
    startedAt: "2025-01-12T13:05:00+08:00",
    resolvedAt: "2025-01-13T09:15:00+08:00",
  },
  {
    code: "SUP-001",
    type: "stock-low",
    recordedQty: 22,
    startedAt: "2025-01-13T16:10:00+08:00",
    resolvedAt: "2025-01-14T10:20:00+08:00",
  },
  {
    code: "VAC-008",
    type: "stock-low",
    recordedQty: 8,
    startedAt: "2025-01-14T11:45:00+08:00",
    resolvedAt: "2025-01-14T17:10:00+08:00",
  },
];

let cachedInitialAlerts: { alerts: AlertRecord[]; nextAlertSeq: number } | null = null;

function buildInitialAlerts(
  temperatures: TemperatureRecord[],
  inventory: InventoryItem[],
): { alerts: AlertRecord[]; nextAlertSeq: number } {
  if (cachedInitialAlerts) return cachedInitialAlerts;

  const alerts: AlertRecord[] = [];
  let seq = 1;
  const nextId = () => `ALT-${String(seq++).padStart(3, "0")}`;

  let ongoingExcursion: {
    type: "temperature-high" | "temperature-low";
    startedAt: string;
    extreme: number;
  } | null = null;

  for (let i = 0; i < temperatures.length; i++) {
    const reading = temperatures[i];

    if (i > 0) {
      const previous = temperatures[i - 1];
      const gapSeconds = getElapsedSeconds(previous.timestamp, reading.timestamp);
      if (gapSeconds >= OUTDATED_THRESHOLD_SECONDS) {
        const startedAt = toPhIso(
          Date.parse(previous.timestamp) + OUTDATED_THRESHOLD_SECONDS * 1000,
        );
        const gapMinutes = Math.round(gapSeconds / 60);
        alerts.push({
          id: nextId(),
          key: `reading-outdated:storage:hist-${i}`,
          type: "reading-outdated",
          title: "Temperature reading unavailable",
          message:
            "No new temperature reading has been received within the configured monitoring interval. Use temporary manual backup recording as appropriate.",
          related: `Last reading before gap: ${previous.temperature.toFixed(1)}°C · ${gapMinutes} min interruption`,
          relatedTarget: STORAGE_UNIT_NAME,
          recordedValue: `${previous.temperature.toFixed(1)}°C (outdated)`,
          guidance:
            "Check device connectivity. Use temporary manual temperature recording if required.",
          startedAt,
          resolvedAt: reading.timestamp,
          acknowledgedAt: reading.timestamp,
        });
      }
    }

    if (reading.status === "above" || reading.status === "below") {
      const type = reading.status === "above" ? "temperature-high" : "temperature-low";
      if (!ongoingExcursion) {
        ongoingExcursion = { type, startedAt: reading.timestamp, extreme: reading.temperature };
      } else if (ongoingExcursion.type === type) {
        ongoingExcursion.extreme =
          type === "temperature-high"
            ? Math.max(ongoingExcursion.extreme, reading.temperature)
            : Math.min(ongoingExcursion.extreme, reading.temperature);
      }
    } else if (ongoingExcursion) {
      const isHigh = ongoingExcursion.type === "temperature-high";
      alerts.push({
        id: nextId(),
        key: `${ongoingExcursion.type}:storage:hist-${i}`,
        type: ongoingExcursion.type,
        title: isHigh ? "High-temperature warning" : "Low-temperature warning",
        message: isHigh
          ? `${STORAGE_UNIT_NAME} recorded ${ongoingExcursion.extreme.toFixed(1)}°C, above the configured upper limit of 8°C. Verify the storage condition.`
          : `${STORAGE_UNIT_NAME} recorded ${ongoingExcursion.extreme.toFixed(1)}°C, below the configured lower limit of 2°C. Verify the storage condition.`,
        related: `${STORAGE_UNIT_NAME} · peak ${ongoingExcursion.extreme.toFixed(1)}°C · configured range 2°C–8°C`,
        relatedTarget: STORAGE_UNIT_NAME,
        recordedValue: `${ongoingExcursion.extreme.toFixed(1)}°C`,
        guidance: "Verify the storage temperature and refer to established storage procedures.",
        startedAt: ongoingExcursion.startedAt,
        resolvedAt: reading.timestamp,
        acknowledgedAt: reading.timestamp,
      });
      ongoingExcursion = null;
    }
  }

  for (const event of RESOLVED_STOCK_HISTORY) {
    const item = inventory.find((entry) => entry.code === event.code);
    if (!item) continue;

    const unitLabel = pluralizeUnit(event.recordedQty, item.unit);
    const isOut = event.type === "stock-out";
    alerts.push({
      id: nextId(),
      key: `${event.type}:${item.id}:hist-${event.startedAt}`,
      type: event.type,
      title: isOut ? "Out-of-stock warning" : "Low-stock warning",
      message: isOut
        ? `${item.name} has no available stock.`
        : `${item.name} has ${event.recordedQty} ${unitLabel} remaining, below its configured minimum stock level of ${item.minimumStock}.`,
      related: `${item.code} · ${event.recordedQty} ${unitLabel} · minimum ${item.minimumStock}`,
      relatedTarget: item.name,
      relatedItemId: item.id,
      recordedValue: `${event.recordedQty} ${unitLabel}`,
      guidance: "Review the affected supply quantity.",
      startedAt: event.startedAt,
      resolvedAt: event.resolvedAt,
      acknowledgedAt: event.resolvedAt,
    });
  }

  for (const item of inventory) {
    const descriptor = buildStockAlertDescriptor(item);
    if (!descriptor) continue;
    alerts.push({
      ...descriptor,
      id: nextId(),
      startedAt: item.updatedAt,
      resolvedAt: null,
      acknowledgedAt: null,
    });
  }

  cachedInitialAlerts = { alerts, nextAlertSeq: seq };
  return cachedInitialAlerts;
}

export function createDefaultFilters(): AppData["filters"] {
  return {
    inventory: {
      search: "",
      status: "all",
      category: "all",
      sortBy: "name-asc",
      recentSearches: [],
    },
    temperature: {
      preset: "24h",
      status: "all",
      startDate: "",
      endDate: "",
      sortOrder: "desc",
    },
    alerts: {
      status: "all",
      type: "all",
    },
  };
}

export function createSeedData(isAuthenticated = false): AppData {
  const temperatures = getSeedTemperatures().map((record) => ({ ...record }));
  const inventory = SEED_INVENTORY.map((item) => ({ ...item }));
  const { alerts, nextAlertSeq } = buildInitialAlerts(temperatures, inventory);

  return {
    isAuthenticated,
    page: "dashboard",
    deviceOnline: true,
    currentDemoTime: DEMO_ANCHOR_END,
    disconnectedAt: null,
    simulation: {
      running: false,
      mode: "normal",
      intervalMs: DEFAULT_SIMULATION_INTERVAL_MS,
    },
    temperatures,
    inventory,
    alerts: alerts.map((alert) => ({ ...alert })),
    nextAlertSeq,
    filters: createDefaultFilters(),
    preferences: {
      sidebarCollapsed: false,
    },
  };
}
