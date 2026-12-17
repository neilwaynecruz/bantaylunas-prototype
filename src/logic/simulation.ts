// Prototype-only simulation helpers (Category B).
// Exclude this module from production Laravel/ESP32 implementation; real readings
// come from the ESP32 + DS18B20 hardware over HTTP/Wi-Fi.

import { TEMPERATURE_LIMITS } from "../constants/monitoring";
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
  limits: { min: number; max: number } = TEMPERATURE_LIMITS,
): number {
  const jitter = Math.sin(stepSeed * 1.91) * 0.14 + Math.cos(stepSeed * 0.73) * 0.1;

  const center = (limits.min + limits.max) / 2;
  const swing = Math.min(0.55, (limits.max - limits.min) / 3);
  const normalTarget = center + Math.sin(stepSeed * 0.35) * swing;
  const target = mode === "high" ? limits.max + 1 : mode === "low" ? limits.min - 1 : normalTarget;
  const maxStep = mode === "normal" ? 0.25 : 0.65;
  const difference = target - previousTemperature;
  const next = previousTemperature + clamp(difference, -maxStep, maxStep);
  const variation =
    mode === "normal" ? jitter * Math.min(0.3, (limits.max - limits.min) / 4) : jitter * 0.3;
  return roundTemperature(
    mode === "normal" ? clamp(next + variation, limits.min, limits.max) : next + variation,
  );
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
