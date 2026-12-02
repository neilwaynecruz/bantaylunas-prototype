import { OUTDATED_THRESHOLD_SECONDS, TEMPERATURE_LIMITS } from "../constants/monitoring";
import type { TemperatureRecord, TemperatureStatus } from "../types";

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
  minutes: number;
}

export const TEMPERATURE_STATUS_LABELS: Record<TemperatureStatus, string> = {
  within: "Within range",
  below: "Below limit",
  above: "Above limit",
};

export function isValidTemperature(value: number): boolean {
  return Number.isFinite(value);
}

export function getTemperatureStatus(
  temperature: number,
  minTemperature = TEMPERATURE_LIMITS.min,
  maxTemperature = TEMPERATURE_LIMITS.max,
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

// Returns the most recent reading received from the simulated IoT sensor,
// ignoring manual backup logs so offline connectivity checks remain honest.
export function getLatestSensorReading(
  records: TemperatureRecord[],
): TemperatureRecord | undefined {
  for (let i = records.length - 1; i >= 0; i--) {
    if (records[i].source === "Simulated sensor") {
      return records[i];
    }
  }
  return undefined;
}

// Returns the most recent manual backup thermometer entry logged by staff.
export function getLatestManualReading(
  records: TemperatureRecord[],
): TemperatureRecord | undefined {
  for (let i = records.length - 1; i >= 0; i--) {
    if (records[i].source === "Manual reading") {
      return records[i];
    }
  }
  return undefined;
}

// The last valid reading stays visible during an interruption for historical context,
// but once elapsed time reaches the threshold it must not be treated as current.
export function isReadingOutdated(
  isDeviceOnline: boolean,
  lastReadingAt: string | undefined,
  currentTimeIso: string,
): boolean {
  if (!lastReadingAt) return true;

  const elapsedSeconds = getElapsedSeconds(lastReadingAt, currentTimeIso);
  if (!isDeviceOnline && elapsedSeconds >= OUTDATED_THRESHOLD_SECONDS) return true;

  return elapsedSeconds >= OUTDATED_THRESHOLD_SECONDS;
}

// Detects genuine connectivity interruptions from the original chronological readings.
export function detectConnectivityGaps(records: TemperatureRecord[]): ChartGap[] {
  const gaps: ChartGap[] = [];

  for (let i = 1; i < records.length; i++) {
    const previous = records[i - 1];
    const current = records[i];
    const gapSeconds = getElapsedSeconds(previous.timestamp, current.timestamp);

    if (gapSeconds > OUTDATED_THRESHOLD_SECONDS) {
      gaps.push({
        fromMs: Date.parse(previous.timestamp),
        toMs: Date.parse(current.timestamp),
        minutes: Math.round(gapSeconds / 60),
      });
    }
  }

  return gaps;
}

export function computeTemperatureStats(
  records: TemperatureRecord[],
  knownGapCount?: number,
): TemperatureStats {
  if (records.length === 0) {
    return {
      latest: null,
      min: null,
      max: null,
      avg: null,
      outOfRangeReadings: 0,
      outOfRangeEvents: 0,
      gapCount: knownGapCount ?? 0,
    };
  }

  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let validCount = 0;
  let outOfRangeReadings = 0;
  let outOfRangeEvents = 0;
  let detectedGaps = 0;
  let wasPreviouslyAbnormal = false;

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (!isValidTemperature(record.temperature)) continue;

    if (record.temperature < min) min = record.temperature;
    if (record.temperature > max) max = record.temperature;
    sum += record.temperature;
    validCount++;

    const isAbnormal = record.status !== "within";
    if (isAbnormal) {
      outOfRangeReadings++;
      if (!wasPreviouslyAbnormal) outOfRangeEvents++;
    }
    wasPreviouslyAbnormal = isAbnormal;

    if (i > 0) {
      const gapSeconds = getElapsedSeconds(records[i - 1].timestamp, record.timestamp);
      if (gapSeconds > OUTDATED_THRESHOLD_SECONDS) {
        detectedGaps++;
        wasPreviouslyAbnormal = false;
      }
    }
  }

  if (validCount === 0) {
    return {
      latest: null,
      min: null,
      max: null,
      avg: null,
      outOfRangeReadings: 0,
      outOfRangeEvents: 0,
      gapCount: knownGapCount ?? detectedGaps,
    };
  }

  return {
    latest: records[records.length - 1],
    min,
    max,
    avg: Number((sum / validCount).toFixed(1)),
    outOfRangeReadings,
    outOfRangeEvents,
    gapCount: knownGapCount ?? detectedGaps,
  };
}

// Splits readings at genuine connectivity gaps before downsampling large ranges
// so missing data is never interpolated and high/low excursions remain visible.
export function buildChartSeries(
  records: TemperatureRecord[],
  maxPoints: number,
  options?: { isStatusFiltered?: boolean; originalGaps?: ChartGap[] },
) {
  if (records.length === 0) {
    return {
      segments: [] as TemperatureRecord[][],
      plotted: [] as TemperatureRecord[],
      gaps: options?.originalGaps ?? ([] as ChartGap[]),
      excursionMarkerIds: new Set<string>(),
      wasDownsampled: false,
    };
  }

  const isStatusFiltered = Boolean(options?.isStatusFiltered);
  const gaps = options?.originalGaps ?? (isStatusFiltered ? [] : detectConnectivityGaps(records));

  // When status-filtered (e.g. "Above limit" only), plot isolated excursion clusters without
  // falsely connecting readings days apart or labeling normal periods as connectivity gaps.
  const connectedSegments: TemperatureRecord[][] = [];
  let currentSegment: TemperatureRecord[] = [records[0]];

  for (let i = 1; i < records.length; i++) {
    const previous = records[i - 1];
    const current = records[i];
    const gapSeconds = getElapsedSeconds(previous.timestamp, current.timestamp);

    if (gapSeconds > OUTDATED_THRESHOLD_SECONDS) {
      connectedSegments.push(currentSegment);
      currentSegment = [current];
    } else {
      currentSegment.push(current);
    }
  }
  connectedSegments.push(currentSegment);

  const sampledSegments =
    records.length <= maxPoints
      ? connectedSegments
      : connectedSegments.map((segment) => {
          const budget = Math.max(4, Math.round((segment.length / records.length) * maxPoints));
          return downsampleSegment(segment, budget);
        });

  const plotted = sampledSegments.flat();
  const excursionMarkerIds = pickExcursionPeakIds(sampledSegments);

  return {
    segments: sampledSegments,
    plotted,
    gaps,
    excursionMarkerIds,
    wasDownsampled: records.length > plotted.length,
  };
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

    let minRecord = interior[startIndex];
    let maxRecord = interior[startIndex];
    let minIndex = startIndex;
    let maxIndex = startIndex;

    for (let i = startIndex + 1; i < endIndex; i++) {
      if (interior[i].temperature < minRecord.temperature) {
        minRecord = interior[i];
        minIndex = i;
      }
      if (interior[i].temperature > maxRecord.temperature) {
        maxRecord = interior[i];
        maxIndex = i;
      }
    }

    if (minIndex === maxIndex) {
      sampled.push(minRecord);
    } else if (minIndex < maxIndex) {
      sampled.push(minRecord, maxRecord);
    } else {
      sampled.push(maxRecord, minRecord);
    }
  }

  sampled.push(segment[segment.length - 1]);
  return sampled;
}
