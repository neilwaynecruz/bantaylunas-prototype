import type { InventoryCategory } from "../types";

export const APP_VERSION = "V1.5";
export const STORAGE_UNIT_NAME = "Storage Unit 01";

// Illustrative limits and intervals for controlled prototype testing.
// Actual requirements depend on each medical product and health-center guidelines.
export const TEMPERATURE_LIMITS = {
  min: 2,
  max: 8,
} as const;

export const CHART_TEMPERATURE_BOUNDS = {
  min: 0,
  max: 11,
} as const;

export const SENSOR_INTERVAL_SECONDS = 60;
export const MISSED_READING_LIMIT = 3;
export const OUTDATED_THRESHOLD_SECONDS = SENSOR_INTERVAL_SECONDS * MISSED_READING_LIMIT;
export const READING_INTERVAL_BOUNDS = { min: 10, max: 3600 } as const;
export const DEFAULT_MONITORING = {
  ...TEMPERATURE_LIMITS,
  intervalSeconds: SENSOR_INTERVAL_SECONDS,
};
export const DEFAULT_SIMULATION_INTERVAL_MS = 3000;
export const SIMULATION_INTERVAL_OPTIONS_MS: readonly number[] = [3000, 1500, 5000];

export const PAGE_SIZES = {
  inventory: 10,
  temperatureHistory: 15,
  alerts: 10,
} as const;

export const INVENTORY_CATEGORIES: readonly InventoryCategory[] = [
  "Medicine",
  "Vaccine",
  "Medical Supply",
];

export const INVENTORY_UNITS: readonly string[] = [
  "Tablet",
  "Capsule",
  "Bottle",
  "Sachet",
  "Vial",
  "Inhaler",
  "Pack",
  "Box",
  "Piece",
  "Roll",
];

// Prototype-only demonstration account (no real authentication or staff identity verification).
export const DEMO_ACCOUNT = {
  email: "staff@bantaylunas.demo",
  password: "bantay123",
  name: "Demo staff",
  role: "Fictional demo account",
  initials: "DS",
} as const;

// Anchor simulated data dynamically to the current real-world minute so dates stay fresh.
export function getLiveAnchorEndMs(): number {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

export const STALE_DEMO_SESSION_MS = 12 * 60 * 60_000;
export const SCENARIO_TARGET_CODE = "MED-020";
export const DEMO_STORAGE_KEY = "bantaylunas-demo-v5";

export const MANUAL_TEMPERATURE_BOUNDS = {
  min: -10,
  max: 40,
} as const;

export const STOCK_MOVEMENT_REASONS = [
  "Restocked",
  "Dispensed",
  "Physical count adjustment",
] as const;
