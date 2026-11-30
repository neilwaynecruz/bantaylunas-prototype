import {
  DEFAULT_SIMULATION_INTERVAL_MS,
  getLiveAnchorEndMs,
  OUTDATED_THRESHOLD_SECONDS,
  STORAGE_UNIT_NAME,
} from "../constants/monitoring";
import { buildStockAlertDescriptor } from "../logic/alerts";
import { pluralizeUnit } from "../logic/inventory";
import { getElapsedSeconds } from "../logic/temperature";
import type { AlertRecord, AppData, InventoryItem, TemperatureRecord } from "../types";
import { toPhIso } from "../utils/formatters";
import { createSeedInventory } from "./inventorySeed";
import { createSeedTemperatures } from "./temperatureSeed";

interface HistoricalStockEvent {
  code: string;
  type: "stock-low" | "stock-out";
  recordedQty: number;
  startedMinutesAgo: number;
  resolvedMinutesAgo: number;
}

const RESOLVED_STOCK_HISTORY: HistoricalStockEvent[] = [
  {
    code: "MED-001",
    type: "stock-low",
    recordedQty: 85,
    startedMinutesAgo: 8625,
    resolvedMinutesAgo: 8240,
  },
  {
    code: "SUP-003",
    type: "stock-low",
    recordedQty: 60,
    startedMinutesAgo: 7120,
    resolvedMinutesAgo: 6895,
  },
  {
    code: "VAC-001",
    type: "stock-low",
    recordedQty: 7,
    startedMinutesAgo: 5810,
    resolvedMinutesAgo: 5490,
  },
  {
    code: "MED-020",
    type: "stock-out",
    recordedQty: 0,
    startedMinutesAgo: 4135,
    resolvedMinutesAgo: 2925,
  },
  {
    code: "SUP-001",
    type: "stock-low",
    recordedQty: 22,
    startedMinutesAgo: 2510,
    resolvedMinutesAgo: 1420,
  },
  {
    code: "VAC-008",
    type: "stock-low",
    recordedQty: 8,
    startedMinutesAgo: 1335,
    resolvedMinutesAgo: 1010,
  },
];

function buildInitialAlerts(
  temperatures: TemperatureRecord[],
  inventory: InventoryItem[],
  anchorEndMs: number,
): { alerts: AlertRecord[]; nextAlertSeq: number } {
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

    const startedAt = toPhIso(anchorEndMs - event.startedMinutesAgo * 60_000);
    const resolvedAt = toPhIso(anchorEndMs - event.resolvedMinutesAgo * 60_000);
    const unitLabel = pluralizeUnit(event.recordedQty, item.unit);
    const isOut = event.type === "stock-out";
    alerts.push({
      id: nextId(),
      key: `${event.type}:${item.id}:hist-${event.startedMinutesAgo}`,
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
      startedAt,
      resolvedAt,
      acknowledgedAt: resolvedAt,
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

  return { alerts, nextAlertSeq: seq };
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
  const anchorEndMs = getLiveAnchorEndMs();
  const temperatures = createSeedTemperatures(anchorEndMs);
  const inventory = createSeedInventory(anchorEndMs);
  const { alerts, nextAlertSeq } = buildInitialAlerts(temperatures, inventory, anchorEndMs);

  return {
    isAuthenticated,
    page: "dashboard",
    deviceOnline: true,
    currentDemoTime: toPhIso(anchorEndMs),
    disconnectedAt: null,
    simulation: {
      running: false,
      mode: "normal",
      intervalMs: DEFAULT_SIMULATION_INTERVAL_MS,
    },
    temperatures,
    inventory,
    alerts,
    nextAlertSeq,
    filters: createDefaultFilters(),
    preferences: {
      sidebarCollapsed: false,
    },
  };
}
