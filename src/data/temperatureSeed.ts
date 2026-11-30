import { DEMO_ANCHOR_END } from "../constants/monitoring";
import { getTemperatureStatus } from "../logic/temperature";
import type { TemperatureRecord } from "../types";
import { toPhIso } from "../utils/formatters";

interface ExcursionWindow {
  startIso: string;
  peakIso: string;
  endIso: string;
  peakTemp: number;
}

interface ConnectivityGapWindow {
  startIso: string;
  endIso: string;
}

const TEMPERATURE_EXCURSIONS: ExcursionWindow[] = [
  {
    startIso: "2025-01-09T14:12:00+08:00",
    peakIso: "2025-01-09T14:26:00+08:00",
    endIso: "2025-01-09T14:42:00+08:00",
    peakTemp: 8.9,
  },
  {
    startIso: "2025-01-10T16:00:00+08:00",
    peakIso: "2025-01-10T16:14:00+08:00",
    endIso: "2025-01-10T16:30:00+08:00",
    peakTemp: 1.5,
  },
  {
    startIso: "2025-01-11T11:05:00+08:00",
    peakIso: "2025-01-11T11:36:00+08:00",
    endIso: "2025-01-11T12:08:00+08:00",
    peakTemp: 9.6,
  },
  {
    startIso: "2025-01-12T21:05:00+08:00",
    peakIso: "2025-01-12T21:20:00+08:00",
    endIso: "2025-01-12T21:38:00+08:00",
    peakTemp: 1.3,
  },
  {
    startIso: "2025-01-13T13:20:00+08:00",
    peakIso: "2025-01-13T13:50:00+08:00",
    endIso: "2025-01-13T14:22:00+08:00",
    peakTemp: 9.2,
  },
  {
    startIso: "2025-01-14T15:35:00+08:00",
    peakIso: "2025-01-14T15:49:00+08:00",
    endIso: "2025-01-14T16:06:00+08:00",
    peakTemp: 8.6,
  },
  {
    startIso: "2025-01-15T02:10:00+08:00",
    peakIso: "2025-01-15T02:23:00+08:00",
    endIso: "2025-01-15T02:38:00+08:00",
    peakTemp: 1.6,
  },
];

// Simulated connectivity interruptions omit readings entirely rather than inventing values or 0°C.
const CONNECTIVITY_GAPS: ConnectivityGapWindow[] = [
  { startIso: "2025-01-10T03:10:00+08:00", endIso: "2025-01-10T03:32:00+08:00" },
  { startIso: "2025-01-12T08:40:00+08:00", endIso: "2025-01-12T09:15:00+08:00" },
  { startIso: "2025-01-14T06:20:00+08:00", endIso: "2025-01-14T06:48:00+08:00" },
  { startIso: "2025-01-15T07:10:00+08:00", endIso: "2025-01-15T07:28:00+08:00" },
];

let cachedReadings: TemperatureRecord[] | null = null;

// Generates a reproducible 7-day temperature series at 60-second intervals for Storage Unit 01.
export function getSeedTemperatures(): TemperatureRecord[] {
  if (cachedReadings) return cachedReadings;

  const endMs = Date.parse(DEMO_ANCHOR_END);
  const totalMinutes = 7 * 24 * 60;
  const startMs = endMs - totalMinutes * 60_000;

  const excursions = TEMPERATURE_EXCURSIONS.map((item) => ({
    startMs: Date.parse(item.startIso),
    peakMs: Date.parse(item.peakIso),
    endMs: Date.parse(item.endIso),
    peakTemp: item.peakTemp,
  }));

  const gaps = CONNECTIVITY_GAPS.map((item) => ({
    startMs: Date.parse(item.startIso),
    endMs: Date.parse(item.endIso),
  }));

  const records: TemperatureRecord[] = [];
  let sequence = 1;

  for (let minute = 0; minute <= totalMinutes; minute++) {
    const timestampMs = startMs + minute * 60_000;
    const isInGap = gaps.some((gap) => timestampMs >= gap.startMs && timestampMs <= gap.endMs);
    if (isInGap) continue;

    const compressorCycle = Math.sin((minute / 52) * Math.PI * 2) * 0.45;
    const dailyDrift = Math.sin(((minute - 240) / 1440) * Math.PI * 2) * 0.32;
    const variation = Math.sin(minute * 1.73) * 0.08 + Math.cos(minute * 0.41) * 0.06;
    let temperature = 5.0 + compressorCycle + dailyDrift + variation;

    for (const excursion of excursions) {
      if (timestampMs >= excursion.startMs && timestampMs <= excursion.endMs) {
        const progress =
          timestampMs <= excursion.peakMs
            ? (timestampMs - excursion.startMs) / Math.max(1, excursion.peakMs - excursion.startMs)
            : (excursion.endMs - timestampMs) / Math.max(1, excursion.endMs - excursion.peakMs);
        const weight = Math.sin(progress * (Math.PI / 2));
        temperature = temperature + (excursion.peakTemp - temperature) * weight;
      }
    }

    if (minute === totalMinutes) {
      temperature = 5.2;
    }

    const rounded = Math.round(temperature * 10) / 10;
    records.push({
      id: `temp-${sequence++}`,
      timestamp: toPhIso(timestampMs),
      temperature: rounded,
      status: getTemperatureStatus(rounded),
      source: "Simulated sensor",
    });
  }

  cachedReadings = records;
  return records;
}
