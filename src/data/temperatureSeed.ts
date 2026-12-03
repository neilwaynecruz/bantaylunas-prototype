import { NORMAL_DEMO_TEMPERATURE } from "../logic/simulation";
import { getTemperatureStatus, roundTemperature } from "../logic/temperature";
import type { TemperatureRecord } from "../types";
import { toPhIso } from "../utils/formatters";

interface RelativeExcursionWindow {
  startMinutesAgo: number;
  peakMinutesAgo: number;
  endMinutesAgo: number;
  peakTemp: number;
}

interface RelativeConnectivityGap {
  startMinutesAgo: number;
  endMinutesAgo: number;
}

// Seven simulated out-of-range events distributed across the past 7 days (2 within the last 24h).
const TEMPERATURE_EXCURSIONS: RelativeExcursionWindow[] = [
  { startMinutesAgo: 8388, peakMinutesAgo: 8374, endMinutesAgo: 8358, peakTemp: 8.9 },
  { startMinutesAgo: 6840, peakMinutesAgo: 6826, endMinutesAgo: 6810, peakTemp: 1.5 },
  { startMinutesAgo: 5695, peakMinutesAgo: 5664, endMinutesAgo: 5632, peakTemp: 9.6 },
  { startMinutesAgo: 3655, peakMinutesAgo: 3640, endMinutesAgo: 3622, peakTemp: 1.3 },
  { startMinutesAgo: 2680, peakMinutesAgo: 2650, endMinutesAgo: 2618, peakTemp: 9.2 },
  { startMinutesAgo: 1105, peakMinutesAgo: 1091, endMinutesAgo: 1074, peakTemp: 8.6 },
  { startMinutesAgo: 470, peakMinutesAgo: 457, endMinutesAgo: 442, peakTemp: 1.6 },
];

// Simulated connectivity interruptions omit readings entirely rather than inventing values or 0°C.
const CONNECTIVITY_GAPS: RelativeConnectivityGap[] = [
  { startMinutesAgo: 7610, endMinutesAgo: 7588 },
  { startMinutesAgo: 4400, endMinutesAgo: 4365 },
  { startMinutesAgo: 1660, endMinutesAgo: 1632 },
  { startMinutesAgo: 170, endMinutesAgo: 152 },
];

// Generates a realistic 7-day temperature series at 60-second intervals ending at anchorEndMs.
export function createSeedTemperatures(anchorEndMs: number): TemperatureRecord[] {
  const totalMinutes = 7 * 24 * 60;
  const startMs = anchorEndMs - totalMinutes * 60_000;

  const excursions = TEMPERATURE_EXCURSIONS.map((item) => ({
    startMs: anchorEndMs - item.startMinutesAgo * 60_000,
    peakMs: anchorEndMs - item.peakMinutesAgo * 60_000,
    endMs: anchorEndMs - item.endMinutesAgo * 60_000,
    peakTemp: item.peakTemp,
  }));

  const gaps = CONNECTIVITY_GAPS.map((item) => ({
    startMs: anchorEndMs - item.startMinutesAgo * 60_000,
    endMs: anchorEndMs - item.endMinutesAgo * 60_000,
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
      temperature = NORMAL_DEMO_TEMPERATURE;
    }

    const rounded = roundTemperature(temperature);
    records.push({
      id: `temp-${sequence++}`,
      timestamp: toPhIso(timestampMs),
      temperature: rounded,
      status: getTemperatureStatus(rounded),
      source: "Simulated sensor",
    });
  }

  return records;
}
