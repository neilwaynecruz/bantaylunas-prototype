// Prototype-only simulation helpers (Category B).
// Exclude this module from production Laravel/ESP32 implementation; real readings
// come from the ESP32 + DS18B20 hardware over HTTP/Wi-Fi.

import type { InventoryItem, SimulationMode } from "../types";
import { roundTemperature } from "./temperature";

// Typical reading used for a normal storage condition and after reconnecting.
export const NORMAL_DEMO_TEMPERATURE = 5.2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// stepSeed makes the small jitter repeatable for the same step, so demos behave consistently.
export function computeNextSimulatedTemperature(
  previousTemperature: number,
  mode: SimulationMode,
  stepSeed: number,
): number {
  const jitter = Math.sin(stepSeed * 1.91) * 0.14 + Math.cos(stepSeed * 0.73) * 0.1;

  // High mode climbs toward 9.3°C by at most 0.65°C per minute, then hovers around it.
  if (mode === "high") {
    const target = 9.3;
    let next: number;
    if (previousTemperature < 8.6) {
      next =
        previousTemperature + Math.min(0.65, target - previousTemperature) + Math.abs(jitter) * 0.5;
    } else {
      next = target + jitter * 1.4;
    }
    return roundTemperature(clamp(next, 2.5, 10.4));
  }

  // Low mode mirrors high mode, falling toward 1.3°C.
  if (mode === "low") {
    const target = 1.3;
    let next: number;
    if (previousTemperature > 1.8) {
      next =
        previousTemperature - Math.min(0.65, previousTemperature - target) - Math.abs(jitter) * 0.5;
    } else {
      next = target + jitter * 1.2;
    }
    return roundTemperature(clamp(next, 0.5, 8.5));
  }

  // Normal mode drifts smoothly toward a typical 4.5°C–5.6°C refrigeration cycle.
  const waveTarget = 5.0 + Math.sin(stepSeed * 0.35) * 0.55;
  const diff = waveTarget - previousTemperature;
  const maxStep = Math.abs(diff) > 1.0 ? 0.75 : 0.25;
  const delta = Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
  const next = previousTemperature + delta + jitter * 0.6;

  return roundTemperature(clamp(next, 2.4, 7.6));
}

// Target quantity for a presentation stock scenario.
// "low" returns null when the minimum is 0, because no positive quantity can be at or below 0.
export function getScenarioStockQuantity(
  item: Pick<InventoryItem, "quantity" | "minimumStock">,
  scenario: "low" | "out" | "replenish",
): number | null {
  if (scenario === "out") return 0;

  if (scenario === "low") {
    if (item.minimumStock <= 0) return null;
    return Math.max(1, Math.floor(item.minimumStock * 0.75));
  }

  // Replenishing always adds stock, even when the item is already above its minimum.
  const restockAmount = Math.max(25, Math.ceil(item.minimumStock / 2));
  return Math.max(item.quantity, item.minimumStock) + restockAmount;
}
