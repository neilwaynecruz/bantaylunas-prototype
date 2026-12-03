// Prototype-only browser persistence (Category B).
// Stores fictional demonstration state in localStorage using compact temperature tuples
// to stay well within browser storage limits; no real credentials or patient data are stored.

import {
  DEFAULT_SIMULATION_INTERVAL_MS,
  DEMO_STORAGE_KEY,
  INVENTORY_CATEGORIES,
  SIMULATION_INTERVAL_OPTIONS_MS,
  STALE_DEMO_SESSION_MS,
} from "../constants/monitoring";
import { createDefaultFilters, createSeedData } from "../data/seedData";
import { isValidQuantity } from "../logic/inventory";
import { getTemperatureStatus, isValidTemperature } from "../logic/temperature";
import type {
  AppData,
  InventoryItem,
  PageId,
  SimulationMode,
  SimulationSettings,
  TemperatureRecord,
} from "../types";

type CompactTemperatureTuple = [
  timestamp: string,
  temperature: number,
  sourceFlag: 0 | 1,
  note?: string,
];

type PersistedDemoState = Omit<AppData, "temperatures"> & {
  temperatures: CompactTemperatureTuple[];
};

const PAGE_IDS: readonly PageId[] = ["dashboard", "temperature", "inventory", "alerts"];
const SIMULATION_MODES: readonly SimulationMode[] = ["normal", "high", "low"];

function isOneOf<T>(value: unknown, options: readonly T[]): value is T {
  return options.includes(value as T);
}

function isValidTemperatureTuple(tuple: unknown): tuple is CompactTemperatureTuple {
  return (
    Array.isArray(tuple) &&
    typeof tuple[0] === "string" &&
    Number.isFinite(Date.parse(tuple[0])) &&
    typeof tuple[1] === "number" &&
    isValidTemperature(tuple[1])
  );
}

function isValidInventoryItem(item: unknown): item is InventoryItem {
  if (typeof item !== "object" || item === null) return false;

  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.code === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.unit === "string" &&
    typeof candidate.updatedAt === "string" &&
    isOneOf(candidate.category, INVENTORY_CATEGORIES) &&
    typeof candidate.quantity === "number" &&
    isValidQuantity(candidate.quantity) &&
    typeof candidate.minimumStock === "number" &&
    isValidQuantity(candidate.minimumStock)
  );
}

// A damaged entry must not become real data, e.g. a missing reading turning into a false
// low-temperature alert, so it is dropped instead of repaired.
function keepValidEntries<T>(
  entries: unknown[],
  isValid: (entry: unknown) => entry is T,
  label: string,
): T[] {
  const validEntries = entries.filter(isValid);
  if (validEntries.length < entries.length) {
    console.warn(`Skipped ${entries.length - validEntries.length} invalid saved ${label}.`);
  }
  return validEntries;
}

function restoreSimulation(saved: Partial<SimulationSettings> | undefined): SimulationSettings {
  return {
    running: Boolean(saved?.running),
    mode: isOneOf(saved?.mode, SIMULATION_MODES) ? saved.mode : "normal",
    // An unexpected interval (e.g. 0) would make the simulation tick nonstop.
    intervalMs: isOneOf(saved?.intervalMs, SIMULATION_INTERVAL_OPTIONS_MS)
      ? saved.intervalMs
      : DEFAULT_SIMULATION_INTERVAL_MS,
  };
}

function toTemperatureRecord(tuple: CompactTemperatureTuple, index: number): TemperatureRecord {
  return {
    id: `temp-${index + 1}`,
    timestamp: tuple[0],
    temperature: tuple[1],
    status: getTemperatureStatus(tuple[1]),
    source: tuple[2] === 1 ? "Manual reading" : "Simulated sensor",
    ...(tuple[3] ? { note: tuple[3] } : {}),
  };
}

function isStaleDemoTime(savedTime: string): boolean {
  const savedTimeMs = Date.parse(savedTime);
  return (
    !Number.isFinite(savedTimeMs) || Math.abs(Date.now() - savedTimeMs) > STALE_DEMO_SESSION_MS
  );
}

export function loadPersistedDemoState(): AppData {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createSeedData();

    const parsed = JSON.parse(raw) as Partial<PersistedDemoState> | null;
    if (
      !parsed ||
      !Array.isArray(parsed.inventory) ||
      !Array.isArray(parsed.temperatures) ||
      !Array.isArray(parsed.alerts) ||
      parsed.temperatures.length === 0
    ) {
      return createSeedData();
    }

    const isAuthenticated = Boolean(parsed.isAuthenticated);
    const page = isOneOf(parsed.page, PAGE_IDS) ? parsed.page : "dashboard";
    const preferences = { sidebarCollapsed: Boolean(parsed.preferences?.sidebarCollapsed) };

    // Timelines older than 12 hours are replaced so the demo dates stay current. Only the
    // sign-in state, open page, and sidebar preference carry over.
    const currentDemoTime = parsed.currentDemoTime ?? "";
    if (isStaleDemoTime(currentDemoTime)) {
      return { ...createSeedData(isAuthenticated), page, preferences };
    }

    const temperatures = keepValidEntries(
      parsed.temperatures,
      isValidTemperatureTuple,
      "readings",
    ).map(toTemperatureRecord);
    if (temperatures.length === 0) return createSeedData(isAuthenticated);

    const inventory = keepValidEntries(parsed.inventory, isValidInventoryItem, "supply records");
    const defaultFilters = createDefaultFilters();

    return {
      isAuthenticated,
      page,
      deviceOnline: parsed.deviceOnline ?? true,
      currentDemoTime,
      disconnectedAt: parsed.disconnectedAt ?? null,
      simulation: restoreSimulation(parsed.simulation),
      temperatures,
      inventory,
      stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : [],
      alerts: parsed.alerts,
      nextAlertSeq: parsed.nextAlertSeq ?? parsed.alerts.length + 1,
      filters: {
        inventory: { ...defaultFilters.inventory, ...parsed.filters?.inventory },
        temperature: { ...defaultFilters.temperature, ...parsed.filters?.temperature },
        alerts: { ...defaultFilters.alerts, ...parsed.filters?.alerts },
      },
      preferences,
    };
  } catch (error) {
    console.warn("BantayLunas demo storage could not be read; restoring initial dataset.", error);
    return createSeedData();
  }
}

export function savePersistedDemoState(data: AppData): void {
  try {
    const payload: PersistedDemoState = {
      ...data,
      temperatures: data.temperatures.map((record) => {
        const sourceFlag: 0 | 1 = record.source === "Manual reading" ? 1 : 0;
        if (record.note) {
          return [record.timestamp, record.temperature, sourceFlag, record.note];
        }
        return [record.timestamp, record.temperature, sourceFlag];
      }),
    };
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    console.warn("BantayLunas demo state could not be saved to localStorage.", error);
  }
}
