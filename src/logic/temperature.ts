import {
  MANUAL_TEMPERATURE_BOUNDS,
  MISSED_READING_LIMIT,
  READING_INTERVAL_BOUNDS,
  SENSOR_INTERVAL_SECONDS,
  OUTDATED_THRESHOLD_SECONDS,
  TEMPERATURE_LIMITS,
} from "../constants/monitoring";
import type {
  BadgeTone,
  DateRangePreset,
  TemperatureRecord,
  MonitoringSettings,
  TemperatureSource,
  TemperatureStatus,
} from "../types";
import { getPhDateKey } from "../utils/formatters";

export interface TemperatureStats {
  latest: TemperatureRecord | null;
  min: number | null;
  max: number | null;
  avg: number | null;
  outOfRangeReadings: number;
  outOfRangeEvents: number;
  gapCount: number;
}

export interface ChartGap {
  fromMs: number;
  toMs: number;
  seconds: number;
}

export interface ChartSeries {
  segments: TemperatureRecord[][];
  plotted: TemperatureRecord[];
  gaps: ChartGap[];
  excursionMarkerIds: Set<string>;
  wasDownsampled: boolean;
}

export const TEMPERATURE_STATUS_LABELS: Record<TemperatureStatus, string> = {
  within: "Within range",
  below: "Below limit",
  above: "Above limit",
};

export function getTemperatureStatusTone(status: TemperatureStatus): BadgeTone {
  return status === "within" ? "success" : "critical";
}

const RANGE_HOURS = { "24h": 24, "3d": 72, "7d": 168 } as const;

// Dates are PHT calendar days (YYYY-MM-DD); a blank date leaves that side open.
export interface CustomDateRange {
  startDate: string;
  endDate: string;
}

export function filterReadingsByRange(
  records: TemperatureRecord[],
  preset: DateRangePreset,
  currentTimeIso: string,
  customRange: CustomDateRange = { startDate: "", endDate: "" },
): TemperatureRecord[] {
  if (preset === "today") {
    const todayKey = getPhDateKey(currentTimeIso);
    return records.filter((record) => getPhDateKey(record.timestamp) === todayKey);
  }

  if (preset === "custom") {
    const { startDate, endDate } = customRange;
    return records.filter((record) => {
      const dateKey = getPhDateKey(record.timestamp);
      return (!startDate || dateKey >= startDate) && (!endDate || dateKey <= endDate);
    });
  }

  const cutoffMs = Date.parse(currentTimeIso) - RANGE_HOURS[preset] * 3_600_000;
  return records.filter((record) => Date.parse(record.timestamp) >= cutoffMs);
}

export function isValidMonitoringSettings(settings: MonitoringSettings): boolean {
  return (
    Number.isFinite(settings.min) &&
    Number.isFinite(settings.max) &&
    settings.min >= MANUAL_TEMPERATURE_BOUNDS.min &&
    settings.max <= MANUAL_TEMPERATURE_BOUNDS.max &&
    settings.min < settings.max &&
    Number.isInteger(settings.min * 10) &&
    Number.isInteger(settings.max * 10) &&
    isValidReadingInterval(settings.intervalSeconds)
  );
}

export function isValidReadingInterval(seconds: unknown): seconds is number {
  return (
    typeof seconds === "number" &&
    Number.isInteger(seconds) &&
    seconds >= READING_INTERVAL_BOUNDS.min &&
    seconds <= READING_INTERVAL_BOUNDS.max
  );
}

export function isValidTemperature(value: number): boolean {
  return Number.isFinite(value);
}

// Typed readings outside these bounds are almost certainly typing mistakes.
export function isTemperatureInputInRange(value: number): boolean {
  return (
    isValidTemperature(value) &&
    value >= MANUAL_TEMPERATURE_BOUNDS.min &&
    value <= MANUAL_TEMPERATURE_BOUNDS.max
  );
}

// Readings are stored and displayed with one decimal place.
export function roundTemperature(value: number): number {
  return Math.round(value * 10) / 10;
}

// Callers must reject invalid values before creating a reading. The fallback only
// stops an unexpected NaN from ever being shown as "within range".
export function getTemperatureStatus(
  temperature: number,
  minTemperature: number = TEMPERATURE_LIMITS.min,
  maxTemperature: number = TEMPERATURE_LIMITS.max,
): TemperatureStatus {
  if (!isValidTemperature(temperature)) return "below";
  if (temperature < minTemperature) return "below";
  if (temperature > maxTemperature) return "above";

  return "within";
}

export function getElapsedSeconds(fromIso: string, toIso: string): number {
  const elapsed = Math.floor((Date.parse(toIso) - Date.parse(fromIso)) / 1000);
  if (!Number.isFinite(elapsed) || elapsed < 0) return 0;

  return elapsed;
}

function findLatestBySource(
  records: TemperatureRecord[],
  source: TemperatureSource,
): TemperatureRecord | undefined {
  for (let i = records.length - 1; i >= 0; i--) {
    if (records[i].source === source) return records[i];
  }

  return undefined;
}

// Ignores manual backup logs so a manual entry never makes an offline sensor look current.
export function getLatestSensorReading(
  records: TemperatureRecord[],
): TemperatureRecord | undefined {
  return findLatestBySource(records, "Simulated sensor");
}

export function getLatestManualReading(
  records: TemperatureRecord[],
): TemperatureRecord | undefined {
  return findLatestBySource(records, "Manual reading");
}

// The last reading stays visible during an interruption for historical context,
// but once elapsed time reaches the threshold it must not be treated as current.
export function isReadingOutdated(
  lastReadingAt: string | undefined,
  currentTimeIso: string,
  thresholdSeconds = OUTDATED_THRESHOLD_SECONDS,
): boolean {
  if (!lastReadingAt) return true;

  return getElapsedSeconds(lastReadingAt, currentTimeIso) >= thresholdSeconds;
}

export function detectConnectivityGaps(records: TemperatureRecord[]): ChartGap[] {
  const gaps: ChartGap[] = [];

  let previousSensor: TemperatureRecord | undefined;
  for (const record of records) {
    if (record.source !== "Simulated sensor") continue;

    if (previousSensor) {
      // The new sample uses the cadence in effect when it was taken.
      const interval = record.intervalSeconds ?? SENSOR_INTERVAL_SECONDS;
      const seconds = getElapsedSeconds(previousSensor.timestamp, record.timestamp);
      if (seconds >= interval * MISSED_READING_LIMIT) {
        gaps.push({
          fromMs: Date.parse(previousSensor.timestamp),
          toMs: Date.parse(record.timestamp),
          seconds,
        });
      }
    }
    previousSensor = record;
  }

  return gaps;
}

export function computeTemperatureStats(records: TemperatureRecord[]): TemperatureStats {
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let validCount = 0;
  let outOfRangeReadings = 0;
  let outOfRangeEvents = 0;
  const gaps = detectConnectivityGaps(records);
  let gapIndex = 0;
  let previousStatus: TemperatureStatus = "within";

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (!isValidTemperature(record.temperature)) continue;

    if (record.temperature < min) min = record.temperature;
    if (record.temperature > max) max = record.temperature;
    sum += record.temperature;
    validCount++;

    // An excursion seen again after a gap counts as a new event, because nothing is
    // known about the storage condition while the sensor was silent.
    if (gaps[gapIndex] && Date.parse(record.timestamp) >= gaps[gapIndex].toMs) {
      gapIndex++;
      previousStatus = "within";
    }

    if (record.status !== "within") {
      outOfRangeReadings++;
      if (previousStatus !== record.status) outOfRangeEvents++;
    }
    previousStatus = record.status;
  }

  if (validCount === 0) {
    return {
      latest: null,
      min: null,
      max: null,
      avg: null,
      outOfRangeReadings: 0,
      outOfRangeEvents: 0,
      gapCount: gaps.length,
    };
  }

  return {
    latest: records[records.length - 1],
    min,
    max,
    avg: Number((sum / validCount).toFixed(1)),
    outOfRangeReadings,
    outOfRangeEvents,
    gapCount: gaps.length,
  };
}

// Splits readings at genuine connectivity gaps before downsampling large ranges
// so missing data is never interpolated and high/low excursions remain visible.
export function buildChartSeries(
  records: TemperatureRecord[],
  maxPoints: number,
  options?: { isStatusFiltered?: boolean; originalGaps?: ChartGap[] },
): ChartSeries {
  // A status filter (e.g. "Above limit" only) removes the normal readings in between,
  // so time jumps there are not connectivity gaps and must not be shaded as such.
  const gaps =
    options?.originalGaps ?? (options?.isStatusFiltered ? [] : detectConnectivityGaps(records));

  if (records.length === 0) {
    return {
      segments: [],
      plotted: [],
      gaps,
      excursionMarkerIds: new Set(),
      wasDownsampled: false,
    };
  }

  // Splitting still happens when status-filtered, so separate excursion clusters
  // are drawn as isolated lines instead of being joined across days.
  const segments = splitAtGaps(records, gaps, options?.isStatusFiltered ?? false);
  const excursionMarkerIds = pickExcursionPeakIds(segments);
  const sampledSegments =
    records.length <= maxPoints
      ? segments
      : segments.map((segment) => {
          const budget = Math.max(4, Math.round((segment.length / records.length) * maxPoints));
          const sampled = new Set(downsampleSegment(segment, budget));
          return segment.filter(
            (record) => sampled.has(record) || excursionMarkerIds.has(record.id),
          );
        });
  const plotted = sampledSegments.flat();

  return {
    segments: sampledSegments,
    plotted,
    gaps,
    excursionMarkerIds,
    wasDownsampled: records.length > plotted.length,
  };
}

function splitAtGaps(
  records: TemperatureRecord[],
  gaps: ChartGap[],
  isStatusFiltered: boolean,
): TemperatureRecord[][] {
  const segments: TemperatureRecord[][] = [];
  let currentSegment: TemperatureRecord[] = [records[0]];
  let gapIndex = 0;

  for (let i = 1; i < records.length; i++) {
    const fromMs = Date.parse(records[i - 1].timestamp);
    const toMs = Date.parse(records[i].timestamp);
    while (gaps[gapIndex] && gaps[gapIndex].toMs <= fromMs) gapIndex++;

    const overlapsGap = gaps[gapIndex] && gaps[gapIndex].fromMs < toMs;
    const interval = records[i].intervalSeconds ?? SENSOR_INTERVAL_SECONDS;
    const skippedReadings = isStatusFiltered && (toMs - fromMs) / 1000 > interval;
    if (overlapsGap || skippedReadings) {
      segments.push(currentSegment);
      currentSegment = [records[i]];
    } else {
      currentSegment.push(records[i]);
    }
  }

  segments.push(currentSegment);
  return segments;
}

// Picks the single peak/lowest reading per out-of-range event so sustained excursions show
// one clean red marker instead of overlapping red dots, while all points stay interactive.
function pickExcursionPeakIds(segments: TemperatureRecord[][]): Set<string> {
  const peakIds = new Set<string>();

  for (const segment of segments) {
    let currentExtreme: TemperatureRecord | null = null;

    for (const record of segment) {
      if (record.status === "within") {
        if (currentExtreme) {
          peakIds.add(currentExtreme.id);
          currentExtreme = null;
        }
        continue;
      }

      if (!currentExtreme || currentExtreme.status !== record.status) {
        if (currentExtreme) peakIds.add(currentExtreme.id);
        currentExtreme = record;
        continue;
      }

      const isMoreExtreme =
        record.status === "above"
          ? record.temperature > currentExtreme.temperature
          : record.temperature < currentExtreme.temperature;

      if (isMoreExtreme) {
        currentExtreme = record;
      }
    }

    if (currentExtreme) {
      peakIds.add(currentExtreme.id);
    }
  }

  return peakIds;
}

// Keeps the first and last reading plus the min and max of each bucket (in time order),
// so short spikes survive downsampling.
function downsampleSegment(segment: TemperatureRecord[], budget: number): TemperatureRecord[] {
  if (segment.length <= 4 || segment.length <= budget) return segment;

  const interior = segment.slice(1, -1);
  const bucketCount = Math.max(1, Math.floor((budget - 2) / 2));
  const bucketSize = interior.length / bucketCount;
  const sampled: TemperatureRecord[] = [segment[0]];

  for (let bucket = 0; bucket < bucketCount; bucket++) {
    const startIndex = Math.floor(bucket * bucketSize);
    const endIndex = Math.min(interior.length, Math.floor((bucket + 1) * bucketSize));
    if (startIndex >= endIndex) continue;

    let minIndex = startIndex;
    let maxIndex = startIndex;

    for (let i = startIndex + 1; i < endIndex; i++) {
      if (interior[i].temperature < interior[minIndex].temperature) minIndex = i;
      if (interior[i].temperature > interior[maxIndex].temperature) maxIndex = i;
    }

    if (minIndex === maxIndex) {
      sampled.push(interior[minIndex]);
    } else if (minIndex < maxIndex) {
      sampled.push(interior[minIndex], interior[maxIndex]);
    } else {
      sampled.push(interior[maxIndex], interior[minIndex]);
    }
  }

  sampled.push(segment[segment.length - 1]);
  return sampled;
}
