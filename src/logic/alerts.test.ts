import { describe, expect, it } from "vitest";
import { createDefaultFilters, createSeedData } from "../data/seedData";
import type { AppData, InventoryItem, TemperatureRecord } from "../types";
import { evaluateActiveAlerts, getActiveAlerts, getResolvedAlerts, syncAlerts } from "./alerts";
import { getTemperatureStatus } from "./temperature";

function buildTestState(overrides?: Partial<AppData>): AppData {
  const baseTemp: TemperatureRecord = {
    id: "temp-1",
    timestamp: "2026-12-03T10:00:00+08:00",
    temperature: 5.2,
    status: "within",
    source: "Simulated sensor",
  };

  const baseItem: InventoryItem = {
    id: "supply-1",
    code: "VAC-001",
    name: "BCG Vaccine",
    category: "Vaccine",
    unit: "Vial",
    quantity: 20,
    minimumStock: 10,
    updatedAt: "2026-12-03T09:30:00+08:00",
  };

  return {
    isAuthenticated: true,
    monitoring: { min: 2, max: 8, intervalSeconds: 60 },
    page: "dashboard",
    deviceOnline: true,
    currentDemoTime: "2026-12-03T10:00:00+08:00",
    disconnectedAt: null,
    simulation: { running: false, mode: "normal", intervalMs: 3000 },
    temperatures: [baseTemp],
    inventory: [baseItem],
    stockMovements: [],
    alerts: [],
    nextAlertSeq: 1,
    filters: createDefaultFilters(),
    preferences: { sidebarCollapsed: false },
    ...overrides,
  };
}

describe("alert engine and safety rules", () => {
  it("uses the selected limits and interval for current alerts", () => {
    const data = buildTestState({ monitoring: { min: 1, max: 4, intervalSeconds: 300 } });
    data.temperatures[0].status = getTemperatureStatus(5.2, 1, 4);
    data.currentDemoTime = "2026-12-03T10:05:00+08:00";
    const alerts = evaluateActiveAlerts(data);
    expect(alerts.find((alert) => alert.type === "temperature-high")?.message).toContain("4°C");
    expect(alerts.some((alert) => alert.type === "reading-outdated")).toBe(false);
  });

  it("creates a high-temperature alert and resolves it automatically when returning to 2°C–8°C", () => {
    const highTempState = buildTestState({
      currentDemoTime: "2026-12-03T10:01:00+08:00",
      temperatures: [
        {
          id: "temp-1",
          timestamp: "2026-12-03T10:01:00+08:00",
          temperature: 9.1,
          status: getTemperatureStatus(9.1),
          source: "Simulated sensor",
        },
      ],
    });

    const withWarning = syncAlerts(highTempState, "2026-12-03T10:01:00+08:00");
    expect(getActiveAlerts(withWarning)).toHaveLength(1);
    expect(getActiveAlerts(withWarning)[0].type).toBe("temperature-high");

    const recoveredState: AppData = {
      ...withWarning,
      currentDemoTime: "2026-12-03T10:02:00+08:00",
      temperatures: [
        ...withWarning.temperatures,
        {
          id: "temp-2",
          timestamp: "2026-12-03T10:02:00+08:00",
          temperature: 5.4,
          status: getTemperatureStatus(5.4),
          source: "Simulated sensor",
        },
      ],
    };

    const afterRecovery = syncAlerts(recoveredState, "2026-12-03T10:02:00+08:00");
    expect(getActiveAlerts(afterRecovery)).toHaveLength(0);
    expect(getResolvedAlerts(afterRecovery)).toHaveLength(1);
  });

  it("keeps the offline sensor alert active even after staff logs a manual backup reading", () => {
    const offlineWithManual = buildTestState({
      deviceOnline: false,
      disconnectedAt: "2026-12-03T10:00:00+08:00",
      currentDemoTime: "2026-12-03T10:06:00+08:00",
      temperatures: [
        {
          id: "temp-1",
          timestamp: "2026-12-03T10:00:00+08:00",
          temperature: 5.2,
          status: "within",
          source: "Simulated sensor",
        },
        {
          id: "temp-2",
          timestamp: "2026-12-03T10:06:00+08:00",
          temperature: 8.9,
          status: "above",
          source: "Manual reading",
          note: "Backup dial thermometer check",
        },
      ],
    });

    const expectedTypes = evaluateActiveAlerts(offlineWithManual).map((alert) => alert.type);
    expect(expectedTypes).toContain("reading-outdated");
    expect(expectedTypes).toContain("temperature-high");
  });

  it("resolves an item's stock alert when the item is deleted from inventory", () => {
    const lowStockState = buildTestState({
      inventory: [
        {
          id: "supply-low",
          code: "MED-006",
          name: "Oral Rehydration Salts",
          category: "Medicine",
          unit: "Sachet",
          quantity: 10,
          minimumStock: 30,
          updatedAt: "2026-12-03T09:50:00+08:00",
        },
      ],
    });

    const withAlert = syncAlerts(lowStockState, "2026-12-03T10:00:00+08:00");
    expect(getActiveAlerts(withAlert)).toHaveLength(1);

    const afterDelete = syncAlerts({ ...withAlert, inventory: [] }, "2026-12-03T10:01:00+08:00");
    expect(getActiveAlerts(afterDelete)).toHaveLength(0);
    expect(getResolvedAlerts(afterDelete)).toHaveLength(1);
  });

  it("keeps a high-temperature alert active while monitoring is lost", () => {
    const highReading: TemperatureRecord = {
      id: "temp-1",
      timestamp: "2026-12-03T10:00:00+08:00",
      temperature: 9.2,
      status: "above",
      source: "Simulated sensor",
    };
    const withWarning = syncAlerts(
      buildTestState({ temperatures: [highReading] }),
      "2026-12-03T10:00:00+08:00",
    );

    const justDisconnected = syncAlerts(
      { ...withWarning, deviceOnline: false, disconnectedAt: "2026-12-03T10:00:00+08:00" },
      "2026-12-03T10:00:00+08:00",
    );
    expect(getActiveAlerts(justDisconnected).map((alert) => alert.type)).toEqual([
      "temperature-high",
    ]);

    const outdated = syncAlerts(
      { ...justDisconnected, currentDemoTime: "2026-12-03T10:04:00+08:00" },
      "2026-12-03T10:04:00+08:00",
    );
    expect(getActiveAlerts(outdated).map((alert) => alert.type)).toEqual([
      "temperature-high",
      "reading-outdated",
    ]);

    const reconnected = syncAlerts(
      {
        ...outdated,
        deviceOnline: true,
        disconnectedAt: null,
        currentDemoTime: "2026-12-03T10:05:00+08:00",
        temperatures: [
          highReading,
          {
            id: "temp-2",
            timestamp: "2026-12-03T10:05:00+08:00",
            temperature: 5.2,
            status: "within",
            source: "Simulated sensor",
          },
        ],
      },
      "2026-12-03T10:05:00+08:00",
    );
    expect(getActiveAlerts(reconnected)).toHaveLength(0);
    expect(getResolvedAlerts(reconnected)).toHaveLength(2);
  });

  it("raises the outdated alert when an online sensor stops sending readings", () => {
    const silentSensor = buildTestState({ currentDemoTime: "2026-12-03T10:03:00+08:00" });

    expect(evaluateActiveAlerts(silentSensor).map((alert) => alert.type)).toEqual([
      "reading-outdated",
    ]);
  });

  it("starts fresh demo data without a false outdated alert", () => {
    const seed = createSeedData(true);
    const types = evaluateActiveAlerts(seed).map((alert) => alert.type);

    expect(types).not.toContain("reading-outdated");
    expect(types).not.toContain("temperature-high");
    expect(types).not.toContain("temperature-low");
  });
});
