import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  CHART_TEMPERATURE_BOUNDS,
  STORAGE_UNIT_NAME,
  TEMPERATURE_LIMITS,
} from "../constants/monitoring";
import { buildChartSeries, TEMPERATURE_STATUS_LABELS, type ChartGap } from "../logic/temperature";
import type { TemperatureRecord } from "../types";
import {
  formatDateTime,
  formatShortDate,
  formatShortDateTime,
  formatTime,
} from "../utils/formatters";

interface TemperatureChartProps {
  records: TemperatureRecord[];
  compact?: boolean;
  offline?: boolean;
  isStatusFiltered?: boolean;
  knownGaps?: ChartGap[];
  onSelectRecord?: (record: TemperatureRecord) => void;
}

const Y_TICKS = [0, 2, 5, 8, 11];

const WIDE_PADDING = { left: 48, right: 54, top: 28, bottom: 44 };

// maxPoints caps how many readings are drawn so the line stays readable.
const CHART_LAYOUTS = {
  narrow: {
    width: 460,
    height: 236,
    padding: { left: 40, right: 44, top: 24, bottom: 38 },
    maxPoints: 64,
    tickCount: 3,
    strokeWidth: 2.3,
  },
  compact: {
    width: 780,
    height: 268,
    padding: WIDE_PADDING,
    maxPoints: 96,
    tickCount: 5,
    strokeWidth: 2.3,
  },
  full: {
    width: 780,
    height: 320,
    padding: WIDE_PADDING,
    maxPoints: 160,
    tickCount: 6,
    strokeWidth: 2.6,
  },
};

function getChartLayout(isNarrow: boolean, compact: boolean) {
  if (isNarrow) return CHART_LAYOUTS.narrow;
  if (compact) return CHART_LAYOUTS.compact;

  return CHART_LAYOUTS.full;
}

function formatAxisTickLabel(iso: string, spanHours: number, isNarrow: boolean): string {
  if (spanHours > 36) return formatShortDate(iso);
  if (spanHours > 18 && !isNarrow) return formatShortDateTime(iso);

  return formatTime(iso);
}

function getDotStyle(options: {
  isLatest: boolean;
  isPeakExcursion: boolean;
  isAbnormal: boolean;
  isSelected: boolean;
  offline: boolean;
}) {
  let radius = 3.2;
  if (options.isSelected) radius = 5.8;
  else if (options.isLatest) radius = 5;
  else if (options.isPeakExcursion) radius = 4.4;

  let fill = "#FFFFFF";
  if (options.isAbnormal) fill = "#AC3D38";
  else if (options.isLatest) fill = options.offline ? "#59636C" : "#153E39";
  else if (options.isSelected) fill = "#153E39";

  let stroke = "#2A7A6E";
  if (options.isLatest || options.isPeakExcursion) stroke = "#FFFFFF";
  else if (options.isAbnormal) stroke = "#AC3D38";

  return { radius, fill, stroke };
}

export function TemperatureChart({
  records,
  compact = false,
  offline = false,
  isStatusFiltered = false,
  knownGaps,
  onSelectRecord,
}: TemperatureChartProps) {
  const titleId = useId();
  const descId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState(780);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;

    const updateWidth = () => {
      const nextWidth = Math.round(element.clientWidth);
      if (nextWidth > 0) setContainerWidth(nextWidth);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const isNarrow = containerWidth < 520;
  const layout = getChartLayout(isNarrow, compact);
  const { width: chartWidth, height, padding } = layout;

  const { segments, plotted, gaps, excursionMarkerIds, minMs, maxMs, spanHours } = useMemo(() => {
    const series = buildChartSeries(records, layout.maxPoints, {
      isStatusFiltered,
      originalGaps: knownGaps,
    });

    if (series.plotted.length === 0) {
      return { ...series, minMs: 0, maxMs: 1, spanHours: 0 };
    }

    const firstMs = Date.parse(series.plotted[0].timestamp);
    const lastMs = Date.parse(series.plotted[series.plotted.length - 1].timestamp);
    const hours = Math.max(0.1, (lastMs - firstMs) / 3_600_000);

    return {
      ...series,
      minMs: firstMs,
      maxMs: Math.max(lastMs, firstMs + 60_000),
      spanHours: hours,
    };
  }, [records, layout.maxPoints, isStatusFiltered, knownGaps]);

  if (plotted.length === 0) {
    return (
      <div className="empty-chart">
        No temperature records match the selected period or filters.
      </div>
    );
  }

  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const { min: minY, max: maxY } = CHART_TEMPERATURE_BOUNDS;

  const getX = (ms: number) =>
    padding.left + ((ms - minMs) / Math.max(1, maxMs - minMs)) * plotWidth;
  const getY = (value: number) => {
    const clamped = Math.min(maxY, Math.max(minY, value));
    return padding.top + ((maxY - clamped) / (maxY - minY)) * plotHeight;
  };

  const pathStrings = segments
    .filter((segment) => segment.length > 1)
    .map((segment) =>
      segment
        .map((record, index) => {
          const x = getX(Date.parse(record.timestamp)).toFixed(1);
          const y = getY(record.temperature).toFixed(1);
          return `${index === 0 ? "M" : "L"}${x},${y}`;
        })
        .join(" "),
    );

  const { tickCount } = layout;
  const xTicks = Array.from({ length: tickCount }, (_, index) => {
    const ms = minMs + (index / Math.max(1, tickCount - 1)) * (maxMs - minMs);
    return {
      ms,
      x: getX(ms),
      label: formatAxisTickLabel(new Date(ms).toISOString(), spanHours, isNarrow),
    };
  });

  const lastPlotted = plotted[plotted.length - 1];
  const latestX = getX(Date.parse(lastPlotted.timestamp));
  const latestY = getY(lastPlotted.temperature);
  const readingLabel = offline ? "Last reading before disconnection" : "Latest reading";
  const readingTime = formatDateTime(lastPlotted.timestamp);
  const readingValue = lastPlotted.temperature.toFixed(1);

  const activeRecord = activeId ? (plotted.find((item) => item.id === activeId) ?? null) : null;
  const activePosition = activeRecord
    ? { x: getX(Date.parse(activeRecord.timestamp)), y: getY(activeRecord.temperature) }
    : null;

  const showIndividualDots = plotted.length <= 36;
  const hasOutOfRange = excursionMarkerIds.size > 0;

  return (
    <div className="chart-container">
      <div className="chart-legend" aria-label="Chart legend">
        <span>
          <i className="chart-legend__band" /> Set limit ({TEMPERATURE_LIMITS.min}°C–
          {TEMPERATURE_LIMITS.max}°C)
        </span>
        <span>
          <i className="chart-legend__line" /> Temperature
        </span>
        {hasOutOfRange && (
          <span>
            <i className="chart-legend__alert" /> Out of range
          </span>
        )}
        {gaps.length > 0 && (
          <span>
            <i className="chart-legend__gap" /> No readings received ({gaps.length})
          </span>
        )}
        <span className="chart-legend__note">
          {records.length.toLocaleString()} recorded {records.length === 1 ? "reading" : "readings"}
        </span>
      </div>

      {offline && (
        <p className="range-note range-note--offline">
          {readingLabel}: <strong>{readingValue}°C</strong> at {readingTime} (current temperature
          unavailable).
        </p>
      )}

      <div
        ref={wrapRef}
        className="chart-wrap chart-wrap--adaptive"
        tabIndex={0}
        role="region"
        aria-label="Interactive temperature chart"
        onMouseLeave={() => setActiveId(null)}
      >
        <svg
          viewBox={`0 0 ${chartWidth} ${height}`}
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
        >
          <title id={titleId}>{`${STORAGE_UNIT_NAME} temperature over time`}</title>
          <desc id={descId}>
            Illustrative set limit is {TEMPERATURE_LIMITS.min} to {TEMPERATURE_LIMITS.max} degrees
            Celsius. {readingLabel}: {readingValue} degrees Celsius at {readingTime}.
            {gaps.length > 0
              ? ` ${gaps.length} period${gaps.length === 1 ? "" : "s"} with no readings received.`
              : ""}
            {offline ? " Current reading unavailable." : ""}
          </desc>

          <rect
            x={padding.left}
            y={getY(TEMPERATURE_LIMITS.max)}
            width={plotWidth}
            height={getY(TEMPERATURE_LIMITS.min) - getY(TEMPERATURE_LIMITS.max)}
            fill="#E5F3E8"
            opacity="0.72"
          />

          {Y_TICKS.map((tick) => {
            const isLimit = tick === TEMPERATURE_LIMITS.min || tick === TEMPERATURE_LIMITS.max;
            return (
              <g key={tick}>
                <line
                  x1={padding.left}
                  x2={chartWidth - padding.right}
                  y1={getY(tick)}
                  y2={getY(tick)}
                  stroke={isLimit ? "#9CC7A8" : "#E5ECE7"}
                  strokeWidth="1"
                  strokeDasharray={isLimit ? "4 4" : undefined}
                />
                <text
                  x={padding.left - 8}
                  y={getY(tick) + 4}
                  textAnchor="end"
                  className="chart-label"
                >
                  {tick}°C
                </text>
              </g>
            );
          })}

          {gaps.map((gap, index) => {
            const x1 = Math.max(padding.left, getX(gap.fromMs));
            const x2 = Math.min(chartWidth - padding.right, getX(gap.toMs));
            if (x2 < padding.left || x1 > chartWidth - padding.right) return null;
            const width = Math.max(5, x2 - x1);
            return (
              <g key={`gap-${index}`}>
                <rect
                  x={x1}
                  y={padding.top}
                  width={width}
                  height={plotHeight}
                  fill="#DDE2E5"
                  opacity="0.58"
                />
                <title>{`No readings received · ${gap.minutes} min interruption`}</title>
              </g>
            );
          })}

          <text
            x={padding.left + 8}
            y={getY(TEMPERATURE_LIMITS.max) + 15}
            textAnchor="start"
            className="chart-range-label"
          >
            {TEMPERATURE_LIMITS.min}°C–{TEMPERATURE_LIMITS.max}°C illustrative limit
          </text>

          {pathStrings.map((path, index) => (
            <path
              key={`seg-${index}`}
              d={path}
              fill="none"
              stroke="#2A7A6E"
              strokeWidth={layout.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {xTicks.map((tick, index) => {
            let anchor: "start" | "middle" | "end" = "middle";
            if (index === 0) anchor = "start";
            else if (index === xTicks.length - 1) anchor = "end";

            return (
              <text
                key={`xt-${index}`}
                x={tick.x}
                y={height - 12}
                textAnchor={anchor}
                className="chart-label"
              >
                {tick.label}
              </text>
            );
          })}

          {plotted.map((record) => {
            const cx = getX(Date.parse(record.timestamp));
            const cy = getY(record.temperature);
            const isLatest = record.id === lastPlotted.id;
            const isSelected = activeId === record.id;
            const isPeakExcursion = excursionMarkerIds.has(record.id);
            const isAbnormal = record.status !== "within";
            const showDot = isLatest || isPeakExcursion || isSelected || showIndividualDots;
            const dot = showDot
              ? getDotStyle({ isLatest, isPeakExcursion, isAbnormal, isSelected, offline })
              : null;

            return (
              <g
                key={record.id}
                className="chart-point"
                tabIndex={showDot ? 0 : -1}
                role="button"
                aria-label={`${formatDateTime(record.timestamp)}, ${record.temperature.toFixed(1)} degrees Celsius, ${TEMPERATURE_STATUS_LABELS[record.status]}`}
                onMouseEnter={() => setActiveId(record.id)}
                onFocus={() => setActiveId(record.id)}
                onClick={() => {
                  setActiveId(record.id);
                  onSelectRecord?.(record);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setActiveId(record.id);
                    onSelectRecord?.(record);
                  }
                }}
              >
                <circle cx={cx} cy={cy} r={10} fill="transparent" />

                {isLatest && !offline && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={9}
                    fill={isAbnormal ? "#AC3D38" : "#2A7A6E"}
                    opacity="0.16"
                  />
                )}

                {dot && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={dot.radius}
                    fill={dot.fill}
                    stroke={dot.stroke}
                    strokeWidth="2"
                  />
                )}
              </g>
            );
          })}

          <g pointerEvents="none">
            <text
              x={Math.min(chartWidth - 4, latestX + 8)}
              y={latestY + 4}
              textAnchor="start"
              className={`chart-latest-label ${lastPlotted.status !== "within" ? "is-alert" : ""}`}
            >
              {readingValue}°C
            </text>
          </g>

          {activeRecord && activePosition && (
            <ChartTooltip
              record={activeRecord}
              position={activePosition}
              plotHeight={plotHeight}
              chartWidth={chartWidth}
              padding={padding}
            />
          )}
        </svg>
      </div>
    </div>
  );
}

function ChartTooltip({
  record,
  position,
  plotHeight,
  chartWidth,
  padding,
}: {
  record: TemperatureRecord;
  position: { x: number; y: number };
  plotHeight: number;
  chartWidth: number;
  padding: { left: number; right: number; top: number; bottom: number };
}) {
  const boxWidth = Math.min(204, chartWidth - padding.left - padding.right);
  const boxHeight = 54;
  const boxX = Math.min(
    chartWidth - padding.right - boxWidth,
    Math.max(padding.left, position.x - boxWidth / 2),
  );
  const boxY =
    position.y > padding.top + boxHeight + 14 ? position.y - boxHeight - 12 : position.y + 14;

  return (
    <g className="chart-tooltip" pointerEvents="none">
      <line
        x1={position.x}
        x2={position.x}
        y1={padding.top}
        y2={padding.top + plotHeight}
        stroke="#153E39"
        strokeOpacity="0.2"
        strokeDasharray="3 3"
      />
      <g transform={`translate(${boxX}, ${boxY})`}>
        <rect width={boxWidth} height={boxHeight} rx={8} fill="#153E39" stroke="#2A5B54" />
        <text x={12} y={21} fill="#FFFFFF" fontSize="11.5" fontWeight="700">
          {record.temperature.toFixed(1)}°C · {TEMPERATURE_STATUS_LABELS[record.status]}
        </text>
        <text x={12} y={39} fill="#D1E4DD" fontSize="10.2">
          {formatDateTime(record.timestamp)}
        </text>
      </g>
    </g>
  );
}
