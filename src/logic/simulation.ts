// Prototype-only simulation helpers (Category B).
// Exclude this module from production Laravel/ESP32 implementation; real readings
// come from the ESP32 + DS18B20 hardware over HTTP/Wi-Fi.

import type { SimulationMode } from "../types";

export function computeNextSimulatedTemperature(
  previousTemperature: number,
  mode: SimulationMode,
  stepSeed: number,
): number {
  const jitter = Math.sin(stepSeed * 1.91) * 0.14 + Math.cos(stepSeed * 0.73) * 0.1;

  if (mode === "high") {
    const target = 9.3;
    const step = previousTemperature < target ? Math.min(0.65, target - previousTemperature) : 0;
    const next =
      previousTemperature < 8.6
        ? previousTemperature + step + Math.abs(jitter) * 0.5
        : target + jitter * 1.4;
    return Math.round(Math.min(10.4, Math.max(2.5, next)) * 10) / 10;
  }

  if (mode === "low") {
    const target = 1.3;
    const step = previousTemperature > target ? Math.min(0.65, previousTemperature - target) : 0;
    const next =
      previousTemperature > 1.8
        ? previousTemperature - step - Math.abs(jitter) * 0.5
        : target + jitter * 1.2;
    return Math.round(Math.max(0.5, Math.min(8.5, next)) * 10) / 10;
  }

  // Normal mode drifts smoothly toward a typical 4.5°C–5.6°C refrigeration cycle.
  const waveTarget = 5.0 + Math.sin(stepSeed * 0.35) * 0.55;
  const diff = waveTarget - previousTemperature;
  const maxStep = Math.abs(diff) > 1.0 ? 0.75 : 0.25;
  const delta = Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
  const next = previousTemperature + delta + jitter * 0.6;

  return Math.round(Math.max(2.4, Math.min(7.6, next)) * 10) / 10;
}

// Calculates a realistic target stock quantity from any item's configured minimum stock.
// Returns null for "low" when minimumStock is 0 because no positive number can be <= 0.
export function getScenarioStockQuantity(
  minimumStock: number,
  scenario: "low" | "out" | "replenish",
): number | null {
  if (scenario === "out") return 0;

  if (scenario === "low") {
    if (minimumStock <= 0) return null;
    return Math.max(1, Math.min(minimumStock, Math.floor(minimumStock * 0.75) || 1));
  }

  return Math.max(minimumStock + 25, Math.ceil(minimumStock * 1.5));
}
