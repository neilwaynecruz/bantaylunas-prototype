import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SIMULATION_INTERVAL_MS, DEMO_STORAGE_KEY } from "../constants/monitoring";
import { createSeedData } from "../data/seedData";
import { loadPersistedDemoState, savePersistedDemoState } from "./storage";

function stubLocalStorage(): Map<string, string> {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("demo data persistence", () => {
  it("restores saved readings, manual notes, and inventory", () => {
    stubLocalStorage();
    const data = createSeedData(true);
    data.temperatures.push({
      id: "manual-1",
      timestamp: data.currentDemoTime,
      temperature: 4.8,
      status: "within",
      source: "Manual reading",
      note: "Dial thermometer check",
    });

    savePersistedDemoState(data);
    const loaded = loadPersistedDemoState();

    expect(loaded.temperatures).toHaveLength(data.temperatures.length);
    expect(loaded.temperatures[loaded.temperatures.length - 1]).toMatchObject({
      temperature: 4.8,
      source: "Manual reading",
      note: "Dial thermometer check",
    });
    expect(loaded.inventory).toEqual(data.inventory);
  });

  it("preserves monitoring settings and classifies saved readings with the selected limits", () => {
    stubLocalStorage();
    const data = createSeedData(true);
    data.monitoring = { min: 4, max: 6, intervalSeconds: 300 };
    data.temperatures.push({
      id: "last",
      timestamp: data.currentDemoTime,
      temperature: 7,
      status: "within",
      source: "Simulated sensor",
      intervalSeconds: 300,
    });
    savePersistedDemoState(data);
    const loaded = loadPersistedDemoState();
    expect(loaded.monitoring).toEqual(data.monitoring);
    expect(loaded.temperatures.at(-1)).toMatchObject({ status: "above", intervalSeconds: 300 });
  });

  it("keeps a recently saved timeline even if the simulation advanced more than 12 hours", () => {
    stubLocalStorage();
    const data = createSeedData(true);
    data.currentDemoTime = new Date(Date.now() + 24 * 3600_000).toISOString();
    savePersistedDemoState(data);
    expect(loadPersistedDemoState().currentDemoTime).toBe(data.currentDemoTime);
  });

  it("skips damaged temperature entries instead of loading them as readings", () => {
    const store = stubLocalStorage();
    savePersistedDemoState(createSeedData(true));

    const saved = JSON.parse(store.get(DEMO_STORAGE_KEY) ?? "{}");
    const validCount = saved.temperatures.length;
    const lastTimestamp = saved.temperatures[validCount - 1][0];
    saved.temperatures.push([lastTimestamp, null, 0], ["not a date", 5.0, 0]);
    store.set(DEMO_STORAGE_KEY, JSON.stringify(saved));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const loaded = loadPersistedDemoState();

    expect(loaded.temperatures).toHaveLength(validCount);
    expect(loaded.temperatures.every((record) => Number.isFinite(record.temperature))).toBe(true);
  });

  it("skips damaged supply records", () => {
    const store = stubLocalStorage();
    const data = createSeedData(true);
    savePersistedDemoState(data);

    const saved = JSON.parse(store.get(DEMO_STORAGE_KEY) ?? "{}");
    saved.inventory.push(null, { ...saved.inventory[0], id: "broken", quantity: -3 });
    store.set(DEMO_STORAGE_KEY, JSON.stringify(saved));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(loadPersistedDemoState().inventory).toEqual(data.inventory);
  });

  it("falls back to safe values for an unknown page or simulation setting", () => {
    const store = stubLocalStorage();
    savePersistedDemoState(createSeedData(true));

    const saved = JSON.parse(store.get(DEMO_STORAGE_KEY) ?? "{}");
    saved.page = "settings";
    saved.simulation = { running: true, mode: "extreme", intervalMs: 0 };
    store.set(DEMO_STORAGE_KEY, JSON.stringify(saved));

    const loaded = loadPersistedDemoState();

    expect(loaded.page).toBe("dashboard");
    expect(loaded.simulation).toEqual({
      running: true,
      mode: "normal",
      intervalMs: DEFAULT_SIMULATION_INTERVAL_MS,
    });
  });
});
