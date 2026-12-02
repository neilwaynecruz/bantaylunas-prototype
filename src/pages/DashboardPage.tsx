import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  ChevronRight,
  PackageCheck,
  PackageX,
  Radio,
  Thermometer,
  WifiOff,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ManualReadingModal } from "../components/ManualReadingModal";
import { StatusBadge } from "../components/StatusBadge";
import { StorageMonitor } from "../components/StorageMonitor";
import { TemperatureChart } from "../components/TemperatureChart";
import { STORAGE_UNIT_NAME } from "../constants/monitoring";
import { getActiveAlerts, getAlertPriority, getAlertSeverity } from "../logic/alerts";
import {
  getInventorySummary,
  getStockStatus,
  getStockStatusTone,
  pluralizeUnit,
  STOCK_STATUS_LABELS,
} from "../logic/inventory";
import {
  computeTemperatureStats,
  getLatestSensorReading,
  isReadingOutdated,
} from "../logic/temperature";
import { useAppState } from "../state/AppState";
import type { AlertRecord, AlertType, StockStatus } from "../types";
import { formatDateTime } from "../utils/formatters";

type OverviewPeriod = "24h" | "3d" | "7d";

const PERIOD_HOURS: Record<OverviewPeriod, number> = {
  "24h": 24,
  "3d": 72,
  "7d": 168,
};

const STOCK_SORT_ORDER: Record<StockStatus, number> = {
  out: 0,
  low: 1,
  sufficient: 2,
};

function getAlertIcon(type: AlertType) {
  if (type === "reading-outdated") return WifiOff;
  if (type.startsWith("temperature")) return Thermometer;

  return AlertTriangle;
}

export function DashboardPage() {
  const { data, dispatchWithUndo, navigateTo } = useAppState();
  const [period, setPeriod] = useState<OverviewPeriod>("24h");
  const [showManualModal, setShowManualModal] = useState(false);

  const summary = useMemo(() => getInventorySummary(data.inventory), [data.inventory]);

  const prioritizedAlerts = useMemo(
    () =>
      [...getActiveAlerts(data)].sort(
        (a, b) =>
          getAlertPriority(a.type) - getAlertPriority(b.type) ||
          b.startedAt.localeCompare(a.startedAt) ||
          a.id.localeCompare(b.id),
      ),
    [data],
  );

  const periodRecords = useMemo(() => {
    const endMs = Date.parse(data.currentDemoTime);
    const cutoffMs = endMs - PERIOD_HOURS[period] * 3_600_000;
    return data.temperatures.filter((record) => Date.parse(record.timestamp) >= cutoffMs);
  }, [data.temperatures, data.currentDemoTime, period]);

  const temperatureStats = useMemo(() => computeTemperatureStats(periodRecords), [periodRecords]);

  const previewItems = useMemo(
    () =>
      [...data.inventory]
        .sort(
          (a, b) =>
            STOCK_SORT_ORDER[getStockStatus(a)] - STOCK_SORT_ORDER[getStockStatus(b)] ||
            a.name.localeCompare(b.name),
        )
        .slice(0, 6),
    [data.inventory],
  );

  const latestSensor = getLatestSensorReading(data.temperatures);
  const isOutdated = isReadingOutdated(
    data.deviceOnline,
    latestSensor?.timestamp,
    data.currentDemoTime,
  );
  const isTemperatureUnavailable = !data.deviceOnline || isOutdated;

  const temperatureShortcutSubtitle = isTemperatureUnavailable
    ? "Current reading unavailable"
    : latestSensor
      ? `${latestSensor.temperature.toFixed(1)}°C · view history`
      : "View history";

  const handleSaveManualReading = (temperature: number, note?: string) => {
    dispatchWithUndo(
      { type: "RECORD_MANUAL_TEMPERATURE", temperature, note },
      `manual reading (${temperature.toFixed(1)}°C)`,
      `Logged manual backup reading (${temperature.toFixed(1)}°C).`,
    );
    setShowManualModal(false);
  };

  const openAlertSource = (alert: AlertRecord) => {
    if (alert.type === "stock-low" || alert.type === "stock-out") {
      navigateTo("inventory", {
        inventorySearch: alert.relatedTarget,
        stockStatus: alert.type === "stock-out" ? "out" : "low",
        fromPage: "dashboard",
        returnLabel: "Back to Monitoring Dashboard",
      });
      return;
    }
    navigateTo("temperature", {
      tempRange: "24h",
      fromPage: "dashboard",
      returnLabel: "Back to Monitoring Dashboard",
    });
  };

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{STORAGE_UNIT_NAME} · One simulated ESP32 + DS18B20 sensor</p>
          <h1>Monitoring Dashboard</h1>
          <p>
            Review current refrigerated storage conditions, simulated device connectivity, community
            health center supply stock, and prioritized active concerns.
          </p>
        </div>
      </header>

      <div className="dashboard-hero">
        <StorageMonitor
          data={data}
          onLogManualReading={() => setShowManualModal(true)}
          onOpenHistory={() =>
            navigateTo("temperature", {
              tempRange: "24h",
              fromPage: "dashboard",
              returnLabel: "Back to Monitoring Dashboard",
            })
          }
        />
        <aside className="summary-rail" aria-label="Interactive monitoring shortcuts">
          <div className="summary-rail__heading">
            <p className="eyebrow">At a glance</p>
            <h2>Center status</h2>
          </div>
          <div className="summary-rail__list">
            <button
              type="button"
              className="summary-rail__item"
              onClick={() =>
                navigateTo("temperature", {
                  tempRange: period,
                  fromPage: "dashboard",
                  returnLabel: "Back to Monitoring Dashboard",
                })
              }
            >
              <div>
                <span className="summary-rail__label">
                  <Thermometer /> Storage temperature
                </span>
                <small>{temperatureShortcutSubtitle}</small>
              </div>
              <strong className="summary-rail__val">
                {isTemperatureUnavailable || !latestSensor
                  ? "—"
                  : `${latestSensor.temperature.toFixed(1)}°C`}
              </strong>
              <ChevronRight className="summary-rail__chev" />
            </button>

            <button
              type="button"
              className="summary-rail__item"
              onClick={() =>
                navigateTo("inventory", {
                  stockStatus: "all",
                  inventorySearch: "",
                  inventoryCategory: "all",
                  fromPage: "dashboard",
                  returnLabel: "Back to Monitoring Dashboard",
                })
              }
            >
              <div>
                <span className="summary-rail__label">
                  <Boxes /> Registered supplies
                </span>
                <small>{summary.sufficient} sufficient stock</small>
              </div>
              <strong className="summary-rail__val">{summary.total}</strong>
              <ChevronRight className="summary-rail__chev" />
            </button>

            <button
              type="button"
              className="summary-rail__item"
              onClick={() =>
                navigateTo("inventory", {
                  stockStatus: "low",
                  inventorySearch: "",
                  inventoryCategory: "all",
                  fromPage: "dashboard",
                  returnLabel: "Back to Monitoring Dashboard",
                })
              }
            >
              <div>
                <span className="summary-rail__label">
                  <PackageCheck /> Low stock items
                </span>
                <small>At or below minimum level</small>
              </div>
              <strong className="summary-rail__val summary-rail__val--warn">{summary.low}</strong>
              <ChevronRight className="summary-rail__chev" />
            </button>

            <button
              type="button"
              className="summary-rail__item"
              onClick={() =>
                navigateTo("inventory", {
                  stockStatus: "out",
                  inventorySearch: "",
                  inventoryCategory: "all",
                  fromPage: "dashboard",
                  returnLabel: "Back to Monitoring Dashboard",
                })
              }
            >
              <div>
                <span className="summary-rail__label">
                  <PackageX /> Out of stock items
                </span>
                <small>Zero quantity available</small>
              </div>
              <strong className="summary-rail__val summary-rail__val--crit">{summary.out}</strong>
              <ChevronRight className="summary-rail__chev" />
            </button>

            <button
              type="button"
              className="summary-rail__item"
              onClick={() =>
                navigateTo("alerts", {
                  alertStatus: "active",
                  alertType: "all",
                  fromPage: "dashboard",
                  returnLabel: "Back to Monitoring Dashboard",
                })
              }
            >
              <div>
                <span className="summary-rail__label">
                  <AlertTriangle /> Active alerts
                </span>
                <small>Ongoing conditions for review</small>
              </div>
              <strong className="summary-rail__val">{prioritizedAlerts.length}</strong>
              <ChevronRight className="summary-rail__chev" />
            </button>
          </div>
        </aside>
      </div>

      <section className="surface chart-section" aria-labelledby="trend-heading">
        <div className="section-heading section-heading--wrap">
          <div>
            <p className="eyebrow">
              <Radio /> {STORAGE_UNIT_NAME} · Recent temperature history
            </p>
            <h2 id="trend-heading">Temperature over time</h2>
          </div>
          <div className="section-heading__actions">
            <div className="segmented segmented--compact" role="group" aria-label="Overview range">
              {(
                [
                  ["24h", "Last 24 hours"],
                  ["3d", "Last 3 days"],
                  ["7d", "Last 7 days"],
                ] as Array<[OverviewPeriod, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={period === key ? "is-active" : ""}
                  aria-pressed={period === key}
                  onClick={() => setPeriod(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => navigateTo("temperature", { tempRange: period })}
            >
              Full history <ArrowRight />
            </button>
          </div>
        </div>

        <div className="temp-overview-stats" aria-label="Period temperature summary">
          <div>
            <span>Latest reading</span>
            <strong>
              {temperatureStats.latest
                ? `${temperatureStats.latest.temperature.toFixed(1)}°C`
                : "—"}
            </strong>
          </div>
          <div>
            <span>Lowest temperature</span>
            <strong>
              {temperatureStats.min !== null ? `${temperatureStats.min.toFixed(1)}°C` : "—"}
            </strong>
          </div>
          <div>
            <span>Highest temperature</span>
            <strong>
              {temperatureStats.max !== null ? `${temperatureStats.max.toFixed(1)}°C` : "—"}
            </strong>
          </div>
          <div>
            <span>Average temperature</span>
            <strong>
              {temperatureStats.avg !== null ? `${temperatureStats.avg.toFixed(1)}°C` : "—"}
            </strong>
          </div>
          <div>
            <span>Out-of-range events</span>
            <strong className={temperatureStats.outOfRangeEvents > 0 ? "stat-alert" : ""}>
              {temperatureStats.outOfRangeEvents}
            </strong>
          </div>
        </div>

        <TemperatureChart records={periodRecords} offline={isTemperatureUnavailable} compact />
        <p className="range-note">
          Summary values use valid readings only and exclude periods with no readings received. The
          2°C–8°C band is an illustrative prototype limit, not a universal storage rule for all
          medical products.
        </p>
      </section>

      <div className="dashboard-lower">
        <section className="surface inventory-preview" aria-labelledby="supplies-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">General supply records</p>
              <h2 id="supplies-heading">Medical supply overview</h2>
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => navigateTo("inventory", { stockStatus: "all" })}
            >
              View all {summary.total} <ArrowRight />
            </button>
          </div>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Medical supply overview table"
          >
            <table>
              <thead>
                <tr>
                  <th>Medical supply</th>
                  <th>Available</th>
                  <th>Min.</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {previewItems.map((item) => {
                  const status = getStockStatus(item);
                  return (
                    <tr
                      key={item.id}
                      className="is-clickable-row"
                      onClick={() =>
                        navigateTo("inventory", {
                          inventorySearch: item.code,
                          stockStatus: "all",
                        })
                      }
                    >
                      <td>
                        <strong>{item.name}</strong>
                        <span className="table-sub">
                          {item.code} · {item.category}
                        </span>
                      </td>
                      <td className="number">
                        <strong>{item.quantity}</strong>{" "}
                        <span className="unit-inline">
                          {pluralizeUnit(item.quantity, item.unit)}
                        </span>
                      </td>
                      <td className="number">{item.minimumStock}</td>
                      <td>
                        <StatusBadge tone={getStockStatusTone(status)}>
                          {STOCK_STATUS_LABELS[status]}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="range-note">
            General inventory includes medicines, vaccines, and medical supplies; not all items
            require refrigeration in {STORAGE_UNIT_NAME}.
          </p>
        </section>

        <section className="surface recent-alerts" aria-labelledby="recent-alerts-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Needs attention</p>
              <h2 id="recent-alerts-heading">Active warnings</h2>
            </div>
            <button
              type="button"
              className="text-link"
              onClick={() => navigateTo("alerts", { alertStatus: "active" })}
            >
              View all ({prioritizedAlerts.length}) <ArrowRight />
            </button>
          </div>
          {prioritizedAlerts.length > 0 ? (
            <div className="compact-alert-list">
              {prioritizedAlerts.slice(0, 5).map((alert) => {
                const Icon = getAlertIcon(alert.type);
                const tone = getAlertSeverity(alert.type);
                return (
                  <article key={alert.id} className="compact-alert">
                    <span className={`compact-alert__icon compact-alert__icon--${tone}`}>
                      <Icon />
                    </span>
                    <div>
                      <strong>{alert.title}</strong>
                      <p>{alert.message}</p>
                      <div className="compact-alert__foot">
                        <span>{formatDateTime(alert.startedAt)}</span>
                        <button
                          type="button"
                          className="inline-jump"
                          onClick={() => openAlertSource(alert)}
                        >
                          {alert.type.startsWith("stock") ? "Inspect supply" : "Inspect storage"} →
                        </button>
                      </div>
                    </div>
                    <StatusBadge tone={tone}>Active</StatusBadge>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <PackageCheck />
              <h3>No active concerns</h3>
              <p>
                Storage monitoring is connected, temperature is within the configured demonstration
                range, and all supplies exceed minimum stock levels.
              </p>
            </div>
          )}
        </section>
      </div>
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
