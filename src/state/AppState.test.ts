import { expect, it } from "vitest";
import { createSeedData } from "../data/seedData";
import { detectConnectivityGaps, getElapsedSeconds } from "../logic/temperature";
import { appReducer } from "./AppState";

it("applies confirmed limits and cadence without changing historical sample intervals", () => {
  const initial = createSeedData(true);
  const latest = initial.temperatures.at(-1)!;
  initial.temperatures = [{ ...latest, intervalSeconds: 60 }];

  expect(initial.monitoring.intervalSeconds).toBe(60);
  const settings = { min: 1, max: 3, intervalSeconds: 300 };
  const updated = appReducer(initial, { type: "SAVE_MONITORING", settings });
  expect(updated.temperatures[0]).toMatchObject({ status: "above", intervalSeconds: 60 });
  expect(updated.simulation.intervalMs).toBe(initial.simulation.intervalMs);
  expect(updated.alerts).toContainEqual(
    expect.objectContaining({
      type: "temperature-high",
      resolvedAt: null,
      message: expect.stringContaining("3°C"),
    }),
  );

  const ticked = appReducer(updated, { type: "SIMULATION_TICK" });
  const next = ticked.temperatures.at(-1)!;
  expect(getElapsedSeconds(latest.timestamp, next.timestamp)).toBe(300);
  expect(next).toMatchObject({ status: "within", intervalSeconds: 300 });
  expect(detectConnectivityGaps(ticked.temperatures)).toHaveLength(0);

  const disconnected = appReducer(ticked, { type: "SET_CONNECTION", online: false });
  expect(disconnected.alerts).toContainEqual(
    expect.objectContaining({
      type: "reading-outdated",
      resolvedAt: null,
    }),
  );
  const reconnected = appReducer(disconnected, { type: "SET_CONNECTION", online: true });
  expect(
    reconnected.alerts.some(
      (alert) => alert.type === "reading-outdated" && alert.resolvedAt === null,
    ),
  ).toBe(false);
  expect(detectConnectivityGaps(reconnected.temperatures)).toHaveLength(1);
});
