import {
  DEFAULT_SIMULATION_INTERVAL_MS,
  DEFAULT_MONITORING,
  getLiveAnchorEndMs,
  OUTDATED_THRESHOLD_SECONDS,
  STORAGE_UNIT_NAME,
} from "../constants/monitoring";
import { buildStockAlertDescriptor } from "../logic/alerts";
import { pluralizeUnit } from "../logic/inventory";
import { getElapsedSeconds } from "../logic/temperature";
import type {
  AlertRecord,
  AppData,
  InventoryItem,
  StockMovementReason,
  StockMovementRecord,
  TemperatureRecord,
} from "../types";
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

interface SeedStockMovement {
  code: string;
  previousQuantity: number;
  newQuantity: number;
  reason: StockMovementReason;
  note: string;
  minutesAgo: number;
}

// Illustrative recent stock movements so staff can immediately preview the audit log.
const INITIAL_STOCK_MOVEMENTS: SeedStockMovement[] = [
  {
    code: "MED-001",
    previousQuantity: 380,
    newQuantity: 480,
    reason: "Restocked",
    note: "Monthly municipal health office replenishment",
    minutesAgo: 105,
  },
  {
    code: "MED-006",
    previousQuantity: 34,
    newQuantity: 18,
    reason: "Dispensed",
    note: "Morning pediatric outpatient consultations",
    minutesAgo: 90,
  },
  {
    code: "MED-010",
    previousQuantity: 12,
    newQuantity: 0,
    reason: "Dispensed",
    note: "Issued last packs during barangay outreach",
    minutesAgo: 82,
  },
  {
    code: "VAC-001",
    previousQuantity: 14,
    newQuantity: 24,
    reason: "Restocked",
    note: "Routine EPI cold-chain delivery",
    minutesAgo: 54,
  },
  {
    code: "VAC-002",
    previousQuantity: 54,
    newQuantity: 48,
    reason: "Dispensed",
    note: "Scheduled infant immunization session",
    minutesAgo: 52,
  },
  {
    code: "VAC-003",
    previousQuantity: 14,
    newQuantity: 8,
    reason: "Dispensed",
    note: "Immunization clinic morning batch",
    minutesAgo: 50,
  },
  {
    code: "SUP-005",
    previousQuantity: 6,
    newQuantity: 4,
    reason: "Physical count adjustment",
    note: "Verified shelf count during shift endorsement",
    minutesAgo: 26,
  },
];

function buildInitialStockMovements(
  inventory: InventoryItem[],
  anchorEndMs: number,
): StockMovementRecord[] {
  const records: StockMovementRecord[] = [];

  for (let i = 0; i < INITIAL_STOCK_MOVEMENTS.length; i++) {
    const entry = INITIAL_STOCK_MOVEMENTS[i];
    const item = inventory.find((supply) => supply.code === entry.code);
    if (!item) continue;

    records.push({
      id: `mov-seed-${i + 1}`,
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      previousQuantity: entry.previousQuantity,
      newQuantity: entry.newQuantity,
      change: entry.newQuantity - entry.previousQuantity,
      unit: item.unit,
      reason: entry.reason,
      note: entry.note,
      recordedAt: toPhIso(anchorEndMs - entry.minutesAgo * 60_000),
    });
  }

  return records;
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
      search: "",
      status: "all",
      type: "all",
    },
  };
}

export function createSeedData(isAuthenticated = false): AppData {
  const anchorEndMs = getLiveAnchorEndMs();
  const temperatures = createSeedTemperatures(anchorEndMs);
  const inventory = createSeedInventory(anchorEndMs);
  const stockMovements = buildInitialStockMovements(inventory, anchorEndMs);
  const { alerts, nextAlertSeq } = buildInitialAlerts(temperatures, inventory, anchorEndMs);

  return {
    isAuthenticated,
    monitoring: { ...DEFAULT_MONITORING },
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
    stockMovements,
    alerts,
    nextAlertSeq,
    filters: createDefaultFilters(),
    preferences: {
      sidebarCollapsed: false,
    },
  };
}
