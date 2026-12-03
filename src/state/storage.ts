// Prototype-only browser persistence (Category B).
// Stores fictional demonstration state in localStorage using compact temperature tuples
// to stay well within browser storage limits; no real credentials or patient data are stored.

import {
  DEFAULT_SIMULATION_INTERVAL_MS,
  DEMO_STORAGE_KEY,
  STALE_DEMO_SESSION_MS,
} from "../constants/monitoring";
import { createDefaultFilters, createSeedData } from "../data/seedData";
import { getTemperatureStatus, isValidTemperature } from "../logic/temperature";
import type { AppData, TemperatureRecord } from "../types";

type CompactTemperatureTuple = [
  timestamp: string,
  temperature: number,
  sourceFlag: 0 | 1,
  note?: string,
];

type PersistedDemoState = Omit<AppData, "temperatures"> & {
  temperatures: CompactTemperatureTuple[];
};

function isValidTemperatureTuple(tuple: unknown): tuple is CompactTemperatureTuple {
  return (
    Array.isArray(tuple) &&
    typeof tuple[0] === "string" &&
    Number.isFinite(Date.parse(tuple[0])) &&
    typeof tuple[1] === "number" &&
    isValidTemperature(tuple[1])
  );
}

export function loadPersistedDemoState(): AppData {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createSeedData();

    const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
    const isValidShape =
      parsed &&
      Array.isArray(parsed.inventory) &&
      Array.isArray(parsed.temperatures) &&
      Array.isArray(parsed.alerts) &&
      parsed.temperatures.length > 0;

    if (!isValidShape) return createSeedData();

    // Refresh cached demonstration timelines that have aged past 12 hours so dates stay current.
    const parsedTimeMs = parsed.currentDemoTime ? Date.parse(parsed.currentDemoTime) : Number.NaN;
    if (
      !Number.isFinite(parsedTimeMs) ||
      Math.abs(Date.now() - parsedTimeMs) > STALE_DEMO_SESSION_MS
    ) {
      const fresh = createSeedData(Boolean(parsed.isAuthenticated));
      return {
        ...fresh,
        page: parsed.page ?? "dashboard",
        preferences: {
          sidebarCollapsed: Boolean(parsed.preferences?.sidebarCollapsed),
        },
      };
    }

    // A damaged entry must not become a real reading (and a false low-temperature alert).
    const savedTuples = parsed.temperatures ?? [];
    const validTuples = savedTuples.filter(isValidTemperatureTuple);
    if (validTuples.length < savedTuples.length) {
      console.warn(`Skipped ${savedTuples.length - validTuples.length} invalid saved readings.`);
    }

    const temperatures: TemperatureRecord[] = validTuples.map((tuple, index) => ({
      id: `temp-${index + 1}`,
      timestamp: tuple[0],
      temperature: tuple[1],
      status: getTemperatureStatus(tuple[1]),
      source: tuple[2] === 1 ? "Manual reading" : "Simulated sensor",
      ...(tuple[3] ? { note: tuple[3] } : {}),
    }));

    const defaults = createDefaultFilters();
    const savedFilters = parsed.filters;
    const base = createSeedData(Boolean(parsed.isAuthenticated));

    return {
      ...base,
      isAuthenticated: Boolean(parsed.isAuthenticated),
      page: parsed.page ?? "dashboard",
      deviceOnline: parsed.deviceOnline ?? true,
      currentDemoTime: parsed.currentDemoTime ?? base.currentDemoTime,
      disconnectedAt: parsed.disconnectedAt ?? null,
      inventory: parsed.inventory ?? base.inventory,
      stockMovements: Array.isArray(parsed.stockMovements)
        ? parsed.stockMovements
        : base.stockMovements,
      alerts: parsed.alerts ?? base.alerts,
      temperatures,
      simulation: parsed.simulation ?? {
        running: false,
        mode: "normal",
        intervalMs: DEFAULT_SIMULATION_INTERVAL_MS,
      },
      nextAlertSeq: parsed.nextAlertSeq ?? (parsed.alerts?.length ?? 0) + 1,
      filters: {
        inventory: { ...defaults.inventory, ...(savedFilters?.inventory ?? {}) },
        temperature: { ...defaults.temperature, ...(savedFilters?.temperature ?? {}) },
        alerts: { ...defaults.alerts, ...(savedFilters?.alerts ?? {}) },
      },
      preferences: {
        sidebarCollapsed: Boolean(parsed.preferences?.sidebarCollapsed),
      },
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
