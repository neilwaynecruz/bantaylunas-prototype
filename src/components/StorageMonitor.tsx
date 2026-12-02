import { Activity, ClipboardPlus, Clock3, Play, Thermometer, Wifi, WifiOff } from "lucide-react";
import {
  CHART_TEMPERATURE_BOUNDS,
  OUTDATED_THRESHOLD_SECONDS,
  STORAGE_UNIT_NAME,
  TEMPERATURE_LIMITS,
} from "../constants/monitoring";
import {
  getElapsedSeconds,
  getLatestManualReading,
  getLatestSensorReading,
  isReadingOutdated,
  TEMPERATURE_STATUS_LABELS,
} from "../logic/temperature";
import type { AppData } from "../types";
import { formatDateTime, formatElapsed } from "../utils/formatters";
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
    data.deviceOnline,
    latestSensor?.timestamp,
    data.currentDemoTime,
  );
  const isUnavailable = !data.deviceOnline || isOutdated;

  // Show a manual backup strip inside the offline view if staff logged a manual check
  // after the last sensor reading arrived.
  const hasRecentManualBackup = Boolean(
    latestManual &&
    (!latestSensor || Date.parse(latestManual.timestamp) > Date.parse(latestSensor.timestamp)),
  );

  const latest = latestSensor;
  const markerPosition = latest
    ? Math.min(96, Math.max(4, (latest.temperature / CHART_TEMPERATURE_BOUNDS.max) * 100))
    : 50;
  const statusTone = latest?.status === "within" ? "success" : "critical";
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
            <StatusBadge tone={statusTone}>{TEMPERATURE_STATUS_LABELS[latest.status]}</StatusBadge>
            <p className="inline-help-row">
              Set limit (demo): {TEMPERATURE_LIMITS.min}°C–{TEMPERATURE_LIMITS.max}°C
              <HelpTip
                label="About the set temperature limit"
                title={`Illustrative limit (${TEMPERATURE_LIMITS.min}°C–${TEMPERATURE_LIMITS.max}°C)`}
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
                body={`If no new reading arrives within ${OUTDATED_THRESHOLD_SECONDS / 60} minutes, the last reading is marked outdated and should not be treated as current.`}
              />
            </span>
            <h3>Do not use the last reading as the current temperature.</h3>
            <p>
              {latest
                ? `Last sensor reading was ${latest.temperature.toFixed(1)}°C at ${formatDateTime(latest.timestamp)} (${formatElapsed(elapsedSeconds)}). `
                : ""}
              Use manual temperature logging temporarily until the device reconnects.
            </p>
            {hasRecentManualBackup && latestManual && (
              <div className="manual-backup-strip">
                <StatusBadge tone={latestManual.status === "within" ? "info" : "critical"}>
                  Manual backup: {latestManual.temperature.toFixed(1)}°C
                </StatusBadge>
                <span>
                  Logged {formatDateTime(latestManual.timestamp)}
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
          <span>Below {TEMPERATURE_LIMITS.min}°C</span>
          <span>
            Set limit ({TEMPERATURE_LIMITS.min}°C–{TEMPERATURE_LIMITS.max}°C)
          </span>
          <span>Above {TEMPERATURE_LIMITS.max}°C</span>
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
          <span>{CHART_TEMPERATURE_BOUNDS.min}°C</span>
          <span>{TEMPERATURE_LIMITS.min}°C</span>
          <span>{TEMPERATURE_LIMITS.max}°C</span>
          <span>{CHART_TEMPERATURE_BOUNDS.max}°C</span>
        </div>
      </div>

      <div className="monitor-meta">
        <span>
          <Clock3 /> Last successful: {latest ? formatDateTime(latest.timestamp) : "None"}{" "}
          <strong className={isOutdated ? "meta-outdated" : ""}>
            ({elapsedLabel}
            {isOutdated ? " · outdated" : ""})
          </strong>
        </span>
        <span>
          {data.deviceOnline ? <Wifi /> : <WifiOff />} Simulated ESP32 + DS18B20 ·{" "}
          {data.deviceOnline ? "communicating (60s interval)" : "connection interrupted"}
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
