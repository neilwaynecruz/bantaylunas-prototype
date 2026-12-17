import { describe, expect, it } from "vitest";
import type { TemperatureRecord } from "../types";
import {
  buildChartSeries,
  computeTemperatureStats,
  detectConnectivityGaps,
  filterReadingsByRange,
  getElapsedSeconds,
  getLatestManualReading,
  getLatestSensorReading,
  getTemperatureStatus,
  isReadingOutdated,
  isValidMonitoringSettings,
  isTemperatureInputInRange,
  type CustomDateRange,
} from "./temperature";

function makeReading(
  id: string,
  timestamp: string,
  temperature: number,
  source: TemperatureRecord["source"] = "Simulated sensor",
): TemperatureRecord {
  return {
    id,
    timestamp,
    temperature,
    status: getTemperatureStatus(temperature),
    source,
  };
}

describe("temperature monitoring logic", () => {
  it("validates configurable limits and reading intervals", () => {
    expect(isValidMonitoringSettings({ min: -2, max: 6, intervalSeconds: 300 })).toBe(true);
    expect(isValidMonitoringSettings({ min: 6, max: 6, intervalSeconds: 300 })).toBe(false);
    expect(isValidMonitoringSettings({ min: 2, max: 8, intervalSeconds: 0 })).toBe(false);
    expect(isReadingOutdated("2026-01-01T00:00:00Z", "2026-01-01T00:10:00Z", 900)).toBe(false);
    expect(isReadingOutdated("2026-01-01T00:00:00Z", "2026-01-01T00:15:00Z", 900)).toBe(true);
  });

  it("uses the new cadence after a settings change and keeps manual readings from hiding an outage", () => {
    const first = makeReading("1", "2026-01-01T00:00:00Z", 5);
    const next = { ...makeReading("2", "2026-01-01T00:05:00Z", 5), intervalSeconds: 300 };
    const manual = makeReading("3", "2026-01-01T00:15:00Z", 5, "Manual reading");
    const recovery = { ...makeReading("4", "2026-01-01T00:20:00Z", 5), intervalSeconds: 300 };

    const series = buildChartSeries([first, next, manual, recovery], 100);
    expect(series.gaps.map((gap) => gap.seconds)).toEqual([900]);
    expect(series.segments.map((segment) => segment.map((reading) => reading.id))).toEqual([
      ["1", "2"],
      ["3"],
      ["4"],
    ]);
  });

  it("classifies temperatures against the 2°C–8°C demonstration limits", () => {
    expect(getTemperatureStatus(1.9)).toBe("below");
    expect(getTemperatureStatus(2.0)).toBe("within");
    expect(getTemperatureStatus(5.2)).toBe("within");
    expect(getTemperatureStatus(8.0)).toBe("within");
    expect(getTemperatureStatus(8.1)).toBe("above");
  });

  it("marks readings outdated once elapsed time reaches 3 minutes (180 seconds)", () => {
    const lastReading = "2026-12-03T10:00:00+08:00";

    expect(isReadingOutdated(lastReading, "2026-12-03T10:02:59+08:00")).toBe(false);
    expect(isReadingOutdated(lastReading, "2026-12-03T10:03:00+08:00")).toBe(true);
    expect(isReadingOutdated(lastReading, "2026-12-03T10:05:00+08:00")).toBe(true);
    expect(isReadingOutdated(undefined, "2026-12-03T10:05:00+08:00")).toBe(true);
  });

  it("accepts typed temperatures only within the -10°C to 40°C input bounds", () => {
    expect(isTemperatureInputInRange(-10)).toBe(true);
    expect(isTemperatureInputInRange(40)).toBe(true);
    expect(isTemperatureInputInRange(-10.1)).toBe(false);
    expect(isTemperatureInputInRange(40.1)).toBe(false);
    expect(isTemperatureInputInRange(Number.NaN)).toBe(false);
  });

  it("filters readings by preset and custom PHT date ranges", () => {
    const now = "2026-12-03T10:00:00+08:00";
    const records = [
      makeReading("old", "2026-11-29T09:00:00+08:00", 5.0),
      makeReading("2d", "2026-12-01T10:00:00+08:00", 5.0),
      makeReading("yesterday", "2026-12-02T09:00:00+08:00", 5.0),
      makeReading("today", "2026-12-03T00:30:00+08:00", 5.0),
    ];
    const ids = (preset: Parameters<typeof filterReadingsByRange>[1], range?: CustomDateRange) =>
      filterReadingsByRange(records, preset, now, range).map((record) => record.id);

    expect(ids("today")).toEqual(["today"]);
    expect(ids("24h")).toEqual(["today"]);
    expect(ids("3d")).toEqual(["2d", "yesterday", "today"]);
    expect(ids("7d")).toEqual(["old", "2d", "yesterday", "today"]);
    expect(ids("custom", { startDate: "2026-12-01", endDate: "2026-12-02" })).toEqual([
      "2d",
      "yesterday",
    ]);
    expect(ids("custom", { startDate: "", endDate: "" })).toHaveLength(4);
  });

  it("computes non-negative elapsed seconds between timestamps", () => {
    expect(getElapsedSeconds("2026-12-03T10:00:00+08:00", "2026-12-03T10:04:30+08:00")).toBe(270);
    expect(getElapsedSeconds("2026-12-03T10:05:00+08:00", "2026-12-03T10:00:00+08:00")).toBe(0);
  });

  it("detects genuine connectivity gaps longer than 3 minutes without inventing values", () => {
    const records = [
      makeReading("t-1", "2026-12-03T10:00:00+08:00", 5.0),
      makeReading("t-2", "2026-12-03T10:01:00+08:00", 5.1),
      makeReading("t-3", "2026-12-03T10:21:00+08:00", 5.3),
    ];

    const gaps = detectConnectivityGaps(records);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].seconds).toBe(1200);
  });

  it("computes min, max, average, and separate out-of-range events accurately", () => {
    const records = [
      makeReading("t-1", "2026-12-03T10:00:00+08:00", 5.0),
      makeReading("t-2", "2026-12-03T10:01:00+08:00", 8.6),
      makeReading("t-3", "2026-12-03T10:02:00+08:00", 9.0),
      makeReading("t-4", "2026-12-03T10:03:00+08:00", 5.2),
      makeReading("t-5", "2026-12-03T10:04:00+08:00", 1.6),
    ];

    const stats = computeTemperatureStats(records);
    expect(stats.min).toBe(1.6);
    expect(stats.max).toBe(9.0);
    expect(stats.avg).toBe(5.9);
    expect(stats.outOfRangeReadings).toBe(3);
    expect(stats.outOfRangeEvents).toBe(2);
  });

  it("counts an excursion seen again after a monitoring gap as a new event", () => {
    const records = [
      makeReading("t-1", "2026-12-03T10:00:00+08:00", 9.0),
      makeReading("t-2", "2026-12-03T10:30:00+08:00", 9.1),
      makeReading("t-3", "2026-12-03T10:31:00+08:00", 5.0),
    ];

    const stats = computeTemperatureStats(records);
    expect(stats.outOfRangeEvents).toBe(2);
    expect(stats.gapCount).toBe(1);
  });

  it("separates latest sensor readings from manual backup logs", () => {
    const records = [
      makeReading("t-1", "2026-12-03T10:00:00+08:00", 5.2, "Simulated sensor"),
      makeReading("t-2", "2026-12-03T10:10:00+08:00", 4.9, "Manual reading"),
    ];

    expect(getLatestSensorReading(records)?.id).toBe("t-1");
    expect(getLatestManualReading(records)?.id).toBe("t-2");
  });

  it("splits chart segments at connectivity gaps and marks peak excursions", () => {
    const records = [
      makeReading("t-1", "2026-12-03T10:00:00+08:00", 5.0),
      makeReading("t-2", "2026-12-03T10:01:00+08:00", 8.8),
      makeReading("t-3", "2026-12-03T10:02:00+08:00", 9.4),
      makeReading("t-4", "2026-12-03T10:03:00+08:00", 5.4),
      makeReading("t-5", "2026-12-03T10:25:00+08:00", 5.1),
    ];

    const series = buildChartSeries(records, 100);
    expect(series.segments).toHaveLength(2);
    expect(series.gaps).toHaveLength(1);
    expect(series.excursionMarkerIds.has("t-3")).toBe(true);
    expect(series.excursionMarkerIds.has("t-2")).toBe(false);
  });

  it("keeps separate excursions visible even when they fall in the same chart sampling bucket", () => {
    const records = [5, 9, 5, 10, 5, 1, 5].map((value, index) =>
      makeReading(String(index), `2026-12-03T10:0${index}:00+08:00`, value),
    );
    const chart = buildChartSeries(records, 4);
    expect([...chart.excursionMarkerIds]).toEqual(["1", "3", "5"]);
    expect(chart.plotted.map((reading) => reading.id)).toEqual(
      expect.arrayContaining(["1", "3", "5"]),
    );
  });
});
