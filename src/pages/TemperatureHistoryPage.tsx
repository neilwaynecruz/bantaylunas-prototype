import {
  ArrowDownUp,
  CalendarDays,
  ClipboardPlus,
  Clock3,
  Download,
  Eye,
  FilterX,
  Printer,
  Radio,
  Thermometer,
  WifiOff,
} from "lucide-react";
import { useMemo, useState } from "react";
import { HelpTip } from "../components/HelpTip";
import { ManualReadingModal } from "../components/ManualReadingModal";
import { Modal } from "../components/Modal";
import { Pagination } from "../components/Pagination";
import { StatusBadge } from "../components/StatusBadge";
import { TemperatureChart } from "../components/TemperatureChart";
import { PAGE_SIZES, STORAGE_UNIT_NAME, TEMPERATURE_LIMITS } from "../constants/monitoring";
import {
  computeTemperatureStats,
  detectConnectivityGaps,
  getLatestSensorReading,
  isReadingOutdated,
  TEMPERATURE_STATUS_LABELS,
} from "../logic/temperature";
import { useAppState } from "../state/AppState";
import type { DateRangePreset, TemperatureRecord, TemperatureStatus } from "../types";
import { buildTemperatureCsv, downloadCsvFile } from "../utils/export";
import { formatDateTime, getPhDateKey, toPhIso } from "../utils/formatters";

const RANGE_PRESETS: Array<{ key: DateRangePreset; label: string }> = [
  { key: "today", label: "Today" },
  { key: "24h", label: "Last 24 hours" },
  { key: "3d", label: "Last 3 days" },
  { key: "7d", label: "Last 7 days" },
  { key: "custom", label: "Custom" },
];

export function TemperatureHistoryPage() {
  const { data, dispatch, dispatchWithUndo, notify } = useAppState();
  const { preset, status, startDate, endDate, sortOrder } = data.filters.temperature;
  const [page, setPage] = useState(1);
  const [selectedRecord, setSelectedRecord] = useState<TemperatureRecord | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);

  const updateFilters = (patch: Partial<typeof data.filters.temperature>) => {
    dispatch({ type: "UPDATE_TEMPERATURE_FILTERS", patch });
    setPage(1);
  };

  const hasInvalidDateRange = Boolean(
    preset === "custom" && startDate && endDate && startDate > endDate,
  );
  const latestSensor = getLatestSensorReading(data.temperatures);
  const isOutdated = isReadingOutdated(latestSensor?.timestamp, data.currentDemoTime);
  const isUnavailable = !data.deviceOnline || isOutdated;

  const dateFiltered = useMemo(() => {
    const endMs = Date.parse(data.currentDemoTime);
    const todayKey = getPhDateKey(data.currentDemoTime);

    return data.temperatures.filter((record) => {
      const recordMs = Date.parse(record.timestamp);
      if (preset === "today") return getPhDateKey(record.timestamp) === todayKey;
      if (preset === "24h") return recordMs >= endMs - 24 * 3_600_000;
      if (preset === "3d") return recordMs >= endMs - 72 * 3_600_000;
      if (preset === "7d") return recordMs >= endMs - 168 * 3_600_000;

      const dateKey = getPhDateKey(record.timestamp);
      return (!startDate || dateKey >= startDate) && (!endDate || dateKey <= endDate);
    });
  }, [data.temperatures, data.currentDemoTime, preset, startDate, endDate]);

  const originalGaps = useMemo(() => detectConnectivityGaps(dateFiltered), [dateFiltered]);

  const records = useMemo(() => {
    if (status === "all") return dateFiltered;
    return dateFiltered.filter((record) => record.status === status);
  }, [dateFiltered, status]);

  // The summary describes the whole selected period; the status filter only narrows the
  // chart and table. Computing on filtered rows would merge separate excursions.
  const stats = useMemo(() => computeTemperatureStats(dateFiltered), [dateFiltered]);

  const sortedRecords = useMemo(
    () => (sortOrder === "desc" ? [...records].reverse() : records),
    [records, sortOrder],
  );

  const pageSize = PAGE_SIZES.temperatureHistory;
  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRecords = useMemo(
    () => sortedRecords.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sortedRecords, safePage, pageSize],
  );

  const hasActiveFilters =
    preset !== "24h" ||
    status !== "all" ||
    Boolean(startDate) ||
    Boolean(endDate) ||
    sortOrder !== "desc";

  const handleClearFilters = () => {
    updateFilters({
      preset: "24h",
      status: "all",
      startDate: "",
      endDate: "",
      sortOrder: "desc",
    });
  };

  const earliestTimestamp = data.temperatures[0]?.timestamp ?? data.currentDemoTime;
  const minDate = getPhDateKey(earliestTimestamp);
  const maxDate = getPhDateKey(data.currentDemoTime);

  const handleSelectPreset = (nextPreset: DateRangePreset) => {
    if (nextPreset === "custom" && !startDate && !endDate) {
      const threeDaysBeforeMs = Math.max(
        Date.parse(earliestTimestamp),
        Date.parse(data.currentDemoTime) - 3 * 24 * 3_600_000,
      );
      updateFilters({
        preset: nextPreset,
        startDate: getPhDateKey(toPhIso(threeDaysBeforeMs)),
        endDate: maxDate,
      });
      return;
    }
    updateFilters({ preset: nextPreset });
  };

  const handleSaveManualReading = (temperature: number, note?: string) => {
    dispatchWithUndo(
      { type: "RECORD_MANUAL_TEMPERATURE", temperature, note },
      `manual reading (${temperature.toFixed(1)}°C)`,
      `Logged manual reading (${temperature.toFixed(1)}°C).`,
    );
    setShowManualModal(false);
    setPage(1);
  };

  const handleExportCsv = () => {
    if (sortedRecords.length === 0) {
      notify("No temperature readings match the current filter to export.", "info");
      return;
    }
    const csv = buildTemperatureCsv(sortedRecords);
    const dateStamp = getPhDateKey(data.currentDemoTime);
    downloadCsvFile(`bantaylunas-temperature-log-${dateStamp}.csv`, csv);
    notify(`Exported ${sortedRecords.length.toLocaleString()} temperature readings to CSV.`);
  };

  const handlePrintLog = () => {
    window.print();
  };

  const activeRangeLabel =
    preset === "custom"
      ? `${startDate || minDate} to ${endDate || maxDate}`
      : (RANGE_PRESETS.find((option) => option.key === preset)?.label ?? "Last 24 hours");

  return (
    <div className="page-stack">
      <div className="print-report-header">
        <div>
          <strong>BantayLunas — Cold-Chain Temperature Log</strong>
          <p>
            {STORAGE_UNIT_NAME} · Range: {activeRangeLabel} · Limit: {TEMPERATURE_LIMITS.min}°C–
            {TEMPERATURE_LIMITS.max}°C (illustrative prototype)
          </p>
        </div>
        <div>
          <span>Generated: {formatDateTime(data.currentDemoTime)} PHT</span>
          <span>
            {sortedRecords.length.toLocaleString()} readings · {stats.outOfRangeEvents} out-of-range
            events
          </span>
        </div>
      </div>

      <header className="page-heading page-heading--action">
        <div>
          <p className="eyebrow">{STORAGE_UNIT_NAME} · 60-second simulated interval</p>
          <h1>Temperature History</h1>
          <p>
            Explore 7 days of chronological simulated sensor readings, connectivity interruptions,
            and manual backup entries.
          </p>
        </div>
        <div className="page-actions no-print">
          <button
            type="button"
            className="button button--secondary button--compact"
            onClick={handleExportCsv}
          >
            <Download /> Export CSV
          </button>
          <button
            type="button"
            className="button button--secondary button--compact"
            onClick={handlePrintLog}
          >
            <Printer /> Print log
          </button>
          <button
            type="button"
            className="button button--primary button--compact"
            onClick={() => setShowManualModal(true)}
          >
            <ClipboardPlus /> Log manual reading
          </button>
        </div>
      </header>

      {isUnavailable && (
        <div className="offline-banner" role="status">
          <WifiOff />
          <div>
            <strong>Current temperature unavailable</strong>
            <p>
              The simulated sensor connection is interrupted. The last sensor reading below is
              historical and must not be treated as a current measurement. Use temporary manual
              backup recording as appropriate.
            </p>
          </div>
          <div className="offline-banner__actions no-print">
            <StatusBadge tone="offline">Outdated reading</StatusBadge>
            <button
              type="button"
              className="button button--secondary button--compact"
              onClick={() => setShowManualModal(true)}
            >
              <ClipboardPlus /> Log manual reading
            </button>
          </div>
        </div>
      )}

      <div className="history-summary history-summary--five">
        <div>
          <span>
            <Clock3 /> Latest reading
          </span>
          <strong>{stats.latest ? `${stats.latest.temperature.toFixed(1)}°C` : "—"}</strong>
          <small>
            {stats.latest
              ? `${formatDateTime(stats.latest.timestamp)}${isUnavailable ? " · outdated" : ""}`
              : "No readings in range"}
          </small>
        </div>
        <div>
          <span>
            <Thermometer /> Lowest temperature
          </span>
          <strong>{stats.min !== null ? `${stats.min.toFixed(1)}°C` : "—"}</strong>
          <small>Lowest valid reading</small>
        </div>
        <div>
          <span>
            <Thermometer /> Highest temperature
          </span>
          <strong>{stats.max !== null ? `${stats.max.toFixed(1)}°C` : "—"}</strong>
          <small>Highest valid reading</small>
        </div>
        <div>
          <span>
            <Radio /> Average temperature
          </span>
          <strong>{stats.avg !== null ? `${stats.avg.toFixed(1)}°C` : "—"}</strong>
          <small>Valid readings only</small>
        </div>
        <div>
          <span className="inline-help-row">
            Out-of-range events
            <HelpTip
              label="About out-of-range events"
              title="Out-of-range events"
              body={`Counts each separate period where temperature went below ${TEMPERATURE_LIMITS.min}°C or above ${TEMPERATURE_LIMITS.max}°C during the selected dates.`}
            />
          </span>
          <strong className={stats.outOfRangeEvents > 0 ? "stat-alert" : ""}>
            {stats.outOfRangeEvents}
          </strong>
          <small>
            {stats.outOfRangeReadings.toLocaleString()} out-of-range readings · {stats.gapCount}{" "}
            {stats.gapCount === 1 ? "missing period" : "missing periods"}
          </small>
        </div>
      </div>

      <section className="surface filter-box" aria-label="Temperature history filters">
        <div className="preset-bar">
          <div className="segmented" role="group" aria-label="Date range presets">
            {RANGE_PRESETS.map((option) => (
              <button
                key={option.key}
                type="button"
                className={preset === option.key ? "is-active" : ""}
                aria-pressed={preset === option.key}
                onClick={() => handleSelectPreset(option.key)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="preset-bar__right">
            <div className="select-with-icon select-with-icon--compact">
              <Thermometer />
              <select
                aria-label="Filter by temperature status"
                value={status}
                onChange={(event) =>
                  updateFilters({ status: event.target.value as "all" | TemperatureStatus })
                }
              >
                <option value="all">All statuses</option>
                <option value="within">
                  Within range ({TEMPERATURE_LIMITS.min}°C–{TEMPERATURE_LIMITS.max}°C)
                </option>
                <option value="above">Above limit (&gt;{TEMPERATURE_LIMITS.max}°C)</option>
                <option value="below">Below limit (&lt;{TEMPERATURE_LIMITS.min}°C)</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="button button--quiet filter-clear"
                onClick={handleClearFilters}
              >
                <FilterX /> Reset
              </button>
            )}
          </div>
        </div>

        {preset === "custom" && (
          <div className="custom-date-row">
            <div className="field field--compact">
              <label htmlFor="start-date">From date (PHT)</label>
              <div className="input-with-icon">
                <CalendarDays />
                <input
                  id="start-date"
                  type="date"
                  value={startDate}
                  min={minDate}
                  max={maxDate}
                  aria-invalid={hasInvalidDateRange || undefined}
                  aria-describedby={hasInvalidDateRange ? "date-range-error" : undefined}
                  onChange={(event) => updateFilters({ startDate: event.target.value })}
                />
              </div>
            </div>
            <div className="field field--compact">
              <label htmlFor="end-date">To date (PHT)</label>
              <div className="input-with-icon">
                <CalendarDays />
                <input
                  id="end-date"
                  type="date"
                  value={endDate}
                  min={minDate}
                  max={maxDate}
                  aria-invalid={hasInvalidDateRange || undefined}
                  aria-describedby={hasInvalidDateRange ? "date-range-error" : undefined}
                  onChange={(event) => updateFilters({ endDate: event.target.value })}
                />
              </div>
            </div>
            {hasInvalidDateRange && (
              <p className="date-range-error" id="date-range-error" role="alert">
                To date must be on or after From date.
              </p>
            )}
          </div>
        )}
      </section>

      {!hasInvalidDateRange && (
        <>
          <section className="surface chart-section" aria-labelledby="history-chart-heading">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Temperature over time · Philippine time</p>
                <h2 id="history-chart-heading">Temperature chart</h2>
              </div>
              <span className="result-count">
                {records.length.toLocaleString()} recorded{" "}
                {records.length === 1 ? "reading" : "readings"}
              </span>
            </div>
            <TemperatureChart
              records={records}
              offline={isUnavailable}
              isStatusFiltered={status !== "all"}
              knownGaps={originalGaps}
              onSelectRecord={(record) => setSelectedRecord(record)}
            />
            <p className="range-note">
              Hover, tap, or focus any point to view details. Soft gray shading marks periods where
              no readings were received. The 2°C–8°C limit is illustrative for this prototype.
            </p>
          </section>

          <section className="surface records-section" aria-labelledby="records-heading">
            <div className="section-heading section-heading--wrap">
              <div>
                <p className="eyebrow">1-minute simulated log</p>
                <h2 id="records-heading">Recorded readings</h2>
              </div>
              <button
                type="button"
                className="button button--secondary button--compact"
                onClick={() => updateFilters({ sortOrder: sortOrder === "desc" ? "asc" : "desc" })}
              >
                <ArrowDownUp />
                {sortOrder === "desc" ? "Newest first" : "Oldest first"}
              </button>
            </div>

            {pageRecords.length > 0 ? (
              <>
                <div className="table-wrap desktop-records">
                  <table>
                    <thead>
                      <tr>
                        <th>Date and time (PHT)</th>
                        <th>Recorded temperature</th>
                        <th>Condition</th>
                        <th>Source</th>
                        <th>
                          <span className="sr-only">Inspect</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRecords.map((record) => (
                        <tr key={record.id}>
                          <td>{formatDateTime(record.timestamp)}</td>
                          <td className="number">
                            <strong>{record.temperature.toFixed(1)}°C</strong>
                          </td>
                          <td>
                            <StatusBadge tone={record.status === "within" ? "success" : "critical"}>
                              {TEMPERATURE_STATUS_LABELS[record.status]}
                            </StatusBadge>
                          </td>
                          <td>
                            {record.source === "Manual reading" ? (
                              <div className="source-cell">
                                <StatusBadge tone="info">Manual reading</StatusBadge>
                                {record.note && <span className="table-sub">{record.note}</span>}
                              </div>
                            ) : (
                              record.source
                            )}
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                onClick={() => setSelectedRecord(record)}
                                aria-label={`Inspect reading from ${formatDateTime(record.timestamp)}`}
                              >
                                <Eye /> Details
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mobile-records">
                  {pageRecords.map((record) => (
                    <article key={record.id}>
                      <div>
                        <strong>{record.temperature.toFixed(1)}°C</strong>
                        <StatusBadge tone={record.status === "within" ? "success" : "critical"}>
                          {TEMPERATURE_STATUS_LABELS[record.status]}
                        </StatusBadge>
                      </div>
                      <p>{formatDateTime(record.timestamp)} PHT</p>
                      <div className="mobile-records__foot">
                        <span>
                          {record.source === "Manual reading" ? (
                            <StatusBadge tone="info">Manual reading</StatusBadge>
                          ) : (
                            record.source
                          )}
                        </span>
                        <button
                          type="button"
                          className="inline-jump"
                          onClick={() => setSelectedRecord(record)}
                        >
                          Details →
                        </button>
                      </div>
                      {record.note && <p className="table-sub">{record.note}</p>}
                    </article>
                  ))}
                </div>

                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={sortedRecords.length}
                  pageSize={pageSize}
                  itemLabel="readings"
                  onPageChange={setPage}
                />
              </>
            ) : (
              <div className="empty-state">
                <FilterX />
                <h3>No matching temperature readings</h3>
                <p>
                  Adjust the selected date range or temperature condition filter to view records.
                </p>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={handleClearFilters}
                >
                  Clear filters
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {selectedRecord && (
        <Modal
          eyebrow="Temperature reading detail"
          title={`${selectedRecord.temperature.toFixed(1)}°C · ${TEMPERATURE_STATUS_LABELS[selectedRecord.status]}`}
          description={`Recorded for ${STORAGE_UNIT_NAME} using simulated monitoring data.`}
          onClose={() => setSelectedRecord(null)}
        >
          <div className="detail-body">
            <dl className="detail-grid">
              <div>
                <dt>Timestamp (PHT)</dt>
                <dd>{formatDateTime(selectedRecord.timestamp)}</dd>
              </div>
              <div>
                <dt>Storage unit</dt>
                <dd>{STORAGE_UNIT_NAME}</dd>
              </div>
              <div>
                <dt>Recorded temperature</dt>
                <dd className="number">{selectedRecord.temperature.toFixed(1)}°C</dd>
              </div>
              <div>
                <dt>Condition</dt>
                <dd>
                  <StatusBadge tone={selectedRecord.status === "within" ? "success" : "critical"}>
                    {TEMPERATURE_STATUS_LABELS[selectedRecord.status]}
                  </StatusBadge>
                </dd>
              </div>
              <div>
                <dt>Configured demo range</dt>
                <dd>
                  {TEMPERATURE_LIMITS.min}°C–{TEMPERATURE_LIMITS.max}°C
                </dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>
                  {selectedRecord.source === "Manual reading" ? (
                    <StatusBadge tone="info">Manual reading</StatusBadge>
                  ) : (
                    selectedRecord.source
                  )}
                </dd>
              </div>
              {selectedRecord.note && (
                <div className="detail-grid__full">
                  <dt>Staff note</dt>
                  <dd>{selectedRecord.note}</dd>
                </div>
              )}
            </dl>
            <p className="detail-note">
              {selectedRecord.source === "Manual reading"
                ? "Manual backup measurement logged in this prototype session. Supports human monitoring and does not determine whether stored products remain safe for use."
                : "Simulated measurement for prototype demonstration only. Temperature records support human monitoring and do not determine whether stored products remain safe for use."}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="button button--primary"
                onClick={() => setSelectedRecord(null)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showManualModal && (
        <ManualReadingModal
          deviceOnline={data.deviceOnline}
          onClose={() => setShowManualModal(false)}
          onConfirm={handleSaveManualReading}
        />
      )}
    </div>
  );
}
