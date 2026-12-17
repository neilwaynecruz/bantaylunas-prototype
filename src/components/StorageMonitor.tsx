import { Activity, ClipboardPlus, Clock3, Play, Thermometer, Wifi, WifiOff } from "lucide-react";
import { STORAGE_UNIT_NAME, MISSED_READING_LIMIT } from "../constants/monitoring";
import {
  getElapsedSeconds,
  getLatestManualReading,
  getLatestSensorReading,
  getTemperatureStatusTone,
  isReadingOutdated,
  TEMPERATURE_STATUS_LABELS,
} from "../logic/temperature";
import type { AppData } from "../types";
import { formatReadingDateTime, formatElapsed } from "../utils/formatters";
import { HelpTip } from "./HelpTip";
import { StatusBadge } from "./StatusBadge";

interface StorageMonitorProps {
  data: AppData;
  onOpenHistory?: () => void;
  onLogManualReading?: () => void;
}

export function StorageMonitor({ data, onOpenHistory, onLogManualReading }: StorageMonitorProps) {
  const latestSensor = getLatestSensorReading(data.temperatures);
  const latestManual = getLatestManualReading(data.temperatures);
  const elapsedSeconds = latestSensor
    ? getElapsedSeconds(latestSensor.timestamp, data.currentDemoTime)
    : 0;
  const isOutdated = isReadingOutdated(
    latestSensor?.timestamp,
    data.currentDemoTime,
    data.monitoring.intervalSeconds * MISSED_READING_LIMIT,
  );
  const isUnavailable = !data.deviceOnline || isOutdated;

  // Show a manual backup strip inside the offline view if staff logged a manual check
  // after the last sensor reading arrived.
  const hasRecentManualBackup = Boolean(
    latestManual &&
    (!latestSensor || Date.parse(latestManual.timestamp) > Date.parse(latestSensor.timestamp)),
  );

  const latest = latestSensor;
  const span = data.monitoring.max - data.monitoring.min;
  const scaleMin = data.monitoring.min - span / 3;
  const scaleMax = data.monitoring.max + span / 2;
  const markerPosition = latest
    ? Math.min(96, Math.max(4, ((latest.temperature - scaleMin) / (scaleMax - scaleMin)) * 100))
    : 50;
  const elapsedLabel = elapsedSeconds === 0 ? "just now" : formatElapsed(elapsedSeconds);

  return (
    <section
      className={`storage-monitor ${isUnavailable ? "storage-monitor--offline" : ""}`}
      aria-labelledby="storage-heading"
    >
      <div className="storage-monitor__header">
        <div>
          <p className="eyebrow">
            <Activity /> Simulated storage monitor
            {data.simulation.running && (
              <span className="sim-pill" title="Accelerated demonstration time">
                <Play /> Live demo
              </span>
            )}
          </p>
          <h2 id="storage-heading">{STORAGE_UNIT_NAME} — Medicine &amp; Vaccine Storage</h2>
        </div>
        <StatusBadge tone={data.deviceOnline ? "success" : "offline"}>
          {data.deviceOnline ? "Simulated device online" : "Simulated device offline"}
        </StatusBadge>
      </div>

      {!isUnavailable && latest ? (
        <div className="reading-row">
          <div>
            <span className="reading-label">Latest reading</span>
            <div className="temperature-reading">
              {latest.temperature.toFixed(1)}
              <span>°C</span>
            </div>
          </div>
          <div className="reading-condition">
            <StatusBadge tone={getTemperatureStatusTone(latest.status)}>
              {TEMPERATURE_STATUS_LABELS[latest.status]}
            </StatusBadge>
            <p className="inline-help-row">
              Set limit (demo): {data.monitoring.min}°C–{data.monitoring.max}°C
              <HelpTip
                label="About the set temperature limit"
                title={`Illustrative limit (${data.monitoring.min}°C–${data.monitoring.max}°C)`}
                body="This range is used for prototype demonstration only. Actual storage requirements depend on each medical product and health center guidelines."
              />
            </p>
          </div>
        </div>
      ) : (
        <div className="unavailable-reading" role="status">
          <WifiOff />
          <div>
            <span className="reading-label inline-help-row">
              Current temperature unavailable
              <HelpTip
                label="About outdated temperature readings"
                title="Outdated temperature reading"
                body={`If no new reading arrives within ${data.monitoring.intervalSeconds * MISSED_READING_LIMIT} seconds, the last reading is marked outdated and should not be treated as current.`}
              />
            </span>
            <h3>Do not use the last reading as the current temperature.</h3>
            <p>
              {latest
                ? `Last sensor reading was ${latest.temperature.toFixed(1)}°C at ${formatReadingDateTime(latest.timestamp)} (${formatElapsed(elapsedSeconds)}). `
                : ""}
              Use manual temperature logging temporarily until the device reconnects.
            </p>
            {hasRecentManualBackup && latestManual && (
              <div className="manual-backup-strip">
                <StatusBadge tone={latestManual.status === "within" ? "info" : "critical"}>
                  Manual backup: {latestManual.temperature.toFixed(1)}°C
                </StatusBadge>
                <span>
                  Logged {formatReadingDateTime(latestManual.timestamp)}
                  {latestManual.note ? ` · ${latestManual.note}` : ""}
                </span>
              </div>
            )}
            {onLogManualReading && (
              <div className="unavailable-reading__actions">
                <button
                  type="button"
                  className="button button--secondary button--compact"
                  onClick={onLogManualReading}
                >
                  <ClipboardPlus /> Log manual reading
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="range">
        <div className="range__labels">
          <span>Below {data.monitoring.min}°C</span>
          <span>
            Set limit ({data.monitoring.min}°C–{data.monitoring.max}°C)
          </span>
          <span>Above {data.monitoring.max}°C</span>
        </div>
        <div
          className="range__track"
          role="img"
          aria-label={
            !isUnavailable && latest
              ? `Temperature range indicator: ${latest.temperature.toFixed(1)} degrees Celsius, ${TEMPERATURE_STATUS_LABELS[latest.status]}`
              : "Temperature range indicator: current reading unavailable"
          }
        >
          <span className="range__low" />
          <span className="range__ok" />
          <span className="range__high" />
          {!isUnavailable && latest && (
            <span
              className={`range__marker ${latest.status !== "within" ? "range__marker--alert" : ""}`}
              style={{ left: `${markerPosition}%` }}
              aria-hidden="true"
            />
          )}
        </div>
        <div className="range__ticks">
          <span>{Number(scaleMin.toFixed(1))}°C</span>
          <span>{data.monitoring.min}°C</span>
          <span>{data.monitoring.max}°C</span>
          <span>{Number(scaleMax.toFixed(1))}°C</span>
        </div>
      </div>

      <div className="monitor-meta">
        <span>
          <Clock3 /> Last successful: {latest ? formatReadingDateTime(latest.timestamp) : "None"}{" "}
          <strong className={isOutdated ? "meta-outdated" : ""}>
            ({elapsedLabel}
            {isOutdated ? " · outdated" : ""})
          </strong>
        </span>
        <span>
          {data.deviceOnline ? <Wifi /> : <WifiOff />} Simulated ESP32 + DS18B20 ·{" "}
          {data.deviceOnline
            ? `communicating (${data.monitoring.intervalSeconds}s interval)`
            : "connection interrupted"}
        </span>
        <span>
          <Thermometer /> 1 monitored storage unit
        </span>
        {onOpenHistory && (
          <button type="button" className="monitor-meta__link" onClick={onOpenHistory}>
            Inspect temperature history →
          </button>
        )}
      </div>
    </section>
  );
}
