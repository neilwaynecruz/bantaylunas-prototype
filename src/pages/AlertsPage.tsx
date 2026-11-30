import {
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  FilterX,
  PackageX,
  Thermometer,
  WifiOff,
} from "lucide-react";
import { useMemo, useState } from "react";
import { HelpTip } from "../components/HelpTip";
import { Pagination } from "../components/Pagination";
import { StatusBadge } from "../components/StatusBadge";
import { PAGE_SIZES } from "../constants/monitoring";
import {
  getActiveAlerts,
  getAlertFamily,
  getAlertSeverity,
  getResolvedAlerts,
} from "../logic/alerts";
import { useAppState } from "../state/AppState";
import type { AlertFamily, AlertRecord, AlertType } from "../types";
import { formatDateTime } from "../utils/formatters";

type TypeFilter = "all" | AlertFamily;
type StatusFilter = "all" | "active" | "resolved";

function getAlertIcon(type: AlertType) {
  if (type === "reading-outdated") return WifiOff;
  if (type.startsWith("stock")) return PackageX;

  return Thermometer;
}

export function AlertsPage() {
  const { data, dispatch, notify, navigateTo } = useAppState();
  const { type: typeFilter, status: statusFilter } = data.filters.alerts;
  const [page, setPage] = useState(1);

  const updateFilters = (patch: Partial<typeof data.filters.alerts>) => {
    dispatch({ type: "UPDATE_ALERT_FILTERS", patch });
    setPage(1);
  };

  const activeCount = getActiveAlerts(data).length;
  const resolvedCount = getResolvedAlerts(data).length;

  const typeCounts = useMemo(() => {
    const statusMatched = data.alerts.filter((alert) => {
      const alertStatus = alert.resolvedAt ? "resolved" : "active";
      return statusFilter === "all" || alertStatus === statusFilter;
    });

    return {
      all: statusMatched.length,
      temperature: statusMatched.filter((alert) => getAlertFamily(alert.type) === "temperature")
        .length,
      inventory: statusMatched.filter((alert) => getAlertFamily(alert.type) === "inventory").length,
      connectivity: statusMatched.filter((alert) => getAlertFamily(alert.type) === "connectivity")
        .length,
    };
  }, [data.alerts, statusFilter]);

  const filteredAlerts = useMemo(
    () =>
      [...data.alerts]
        .filter((alert) => {
          const family = getAlertFamily(alert.type);
          const alertStatus = alert.resolvedAt ? "resolved" : "active";
          return (
            (typeFilter === "all" || family === typeFilter) &&
            (statusFilter === "all" || alertStatus === statusFilter)
          );
        })
        .sort((a, b) => {
          const aOrder = a.resolvedAt === null ? 0 : 1;
          const bOrder = b.resolvedAt === null ? 0 : 1;
          if (statusFilter === "all" && aOrder !== bOrder) return aOrder - bOrder;
          return Date.parse(b.startedAt) - Date.parse(a.startedAt) || b.id.localeCompare(a.id);
        }),
    [data.alerts, typeFilter, statusFilter],
  );

  const pageSize = PAGE_SIZES.alerts;
  const totalPages = Math.max(1, Math.ceil(filteredAlerts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageAlerts = useMemo(
    () => filteredAlerts.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredAlerts, safePage, pageSize],
  );

  const hasFilters = typeFilter !== "all" || statusFilter !== "all";

  const handleClearFilters = () => {
    updateFilters({ type: "all", status: "all" });
  };

  const handleAcknowledge = (id: string) => {
    dispatch({ type: "ACKNOWLEDGE_ALERT", id });
    notify("Alert marked as reviewed. Underlying condition remains active.", "info");
  };

  const handleInspect = (alert: AlertRecord) => {
    if (alert.type.startsWith("stock")) {
      navigateTo("inventory", {
        inventorySearch: alert.relatedTarget,
        stockStatus: "all",
        inventoryCategory: "all",
        fromPage: "alerts",
        returnLabel: "Back to Alerts",
      });
      return;
    }
    navigateTo("temperature", {
      tempRange: "7d",
      fromPage: "alerts",
      returnLabel: "Back to Alerts",
    });
  };

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Needs attention &amp; past alerts</p>
          <h1 className="inline-help-row">
            Alerts
            <HelpTip
              label="About active and past alerts"
              title="Active vs. resolved alerts"
              body="Active alerts show ongoing storage, connection, or stock issues and cannot be dismissed. They move to Resolved automatically once the issue is fixed."
            />
          </h1>
          <p>
            Review active storage, connection, and stock warnings alongside past resolved alerts
            from the 7-day demo history.
          </p>
        </div>
        <div className="active-count">
          <span>{activeCount}</span>
          <p>
            <strong>{activeCount === 1 ? "Active alert" : "Active alerts"}</strong>
            <small>{resolvedCount} past alerts resolved</small>
          </p>
        </div>
      </header>

      <div className="alert-principle">
        <AlertTriangle />
        <div>
          <strong>Alerts support human review — not clinical decisions</strong>
          <p>
            Ongoing conditions cannot be dismissed to make the dashboard appear normal. Marking an
            active alert as reviewed records staff awareness only; resolving the underlying
            temperature, connectivity, or stock condition automatically resolves the alert.
          </p>
        </div>
      </div>

      <section className="surface alerts-section">
        <div className="alert-toolbar">
          <div className="segmented" role="group" aria-label="Filter alert status">
            {(
              [
                ["all", `All (${data.alerts.length})`],
                ["active", `Active (${activeCount})`],
                ["resolved", `Resolved (${resolvedCount})`],
              ] as Array<[StatusFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={statusFilter === key ? "is-active" : ""}
                aria-pressed={statusFilter === key}
                onClick={() => updateFilters({ status: key })}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="select-with-icon">
            <FilterX />
            <select
              aria-label="Filter alert category"
              value={typeFilter}
              onChange={(event) => updateFilters({ type: event.target.value as TypeFilter })}
            >
              <option value="all">All types ({typeCounts.all})</option>
              <option value="temperature">Temperature ({typeCounts.temperature})</option>
              <option value="inventory">Inventory ({typeCounts.inventory})</option>
              <option value="connectivity">Connectivity ({typeCounts.connectivity})</option>
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              className="button button--quiet filter-clear"
              onClick={handleClearFilters}
            >
              <FilterX /> Clear
            </button>
          )}

          <span className="result-count">
            {filteredAlerts.length} {filteredAlerts.length === 1 ? "alert" : "alerts"}
          </span>
        </div>

        {pageAlerts.length > 0 ? (
          <>
            <div className="alert-list">
              {pageAlerts.map((alert) => (
                <AlertItem
                  key={alert.id}
                  alert={alert}
                  onAcknowledge={() => handleAcknowledge(alert.id)}
                  onInspect={() => handleInspect(alert)}
                />
              ))}
            </div>
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredAlerts.length}
              pageSize={pageSize}
              itemLabel="alerts"
              onPageChange={setPage}
            />
          </>
        ) : (
          <div className="empty-state">
            <CheckCircle2 />
            <h3>No matching alerts</h3>
            <p>There are no alert records matching the selected status and type filters.</p>
            <button type="button" className="button button--secondary" onClick={handleClearFilters}>
              Clear filters
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function AlertItem({
  alert,
  onAcknowledge,
  onInspect,
}: {
  alert: AlertRecord;
  onAcknowledge: () => void;
  onInspect: () => void;
}) {
  const isResolved = alert.resolvedAt !== null;
  const Icon = getAlertIcon(alert.type);
  const severity = getAlertSeverity(alert.type);

  return (
    <article className={`alert-item ${isResolved ? "is-resolved" : ""}`}>
      <span className={`alert-item__icon alert-item__icon--${severity}`}>
        <Icon />
      </span>
      <div className="alert-item__body">
        <div className="alert-item__title">
          <div>
            <div className="alert-item__heading-row">
              <span className="code-pill">{alert.id}</span>
              <h2>{alert.title}</h2>
            </div>
            <span>
              {alert.relatedTarget} · Detected {formatDateTime(alert.startedAt)} PHT
            </span>
          </div>
          <div className="alert-item__badges">
            {!isResolved && alert.acknowledgedAt && <StatusBadge tone="info">Reviewed</StatusBadge>}
            <StatusBadge tone={isResolved ? "success" : severity}>
              {isResolved ? "Resolved" : "Active"}
            </StatusBadge>
          </div>
        </div>
        <p>{alert.message}</p>
        <div className="alert-detail">
          <strong>{alert.related}</strong>
          <span>{isResolved ? `Guidance at the time: ${alert.guidance}` : alert.guidance}</span>
        </div>
        <div className="alert-item__footer">
          {alert.resolvedAt ? (
            <p className="resolution">
              <CheckCircle2 /> Issue resolved {formatDateTime(alert.resolvedAt)}
            </p>
          ) : (
            <div className="alert-item__actions">
              {!alert.acknowledgedAt ? (
                <button type="button" className="alert-ack-btn" onClick={onAcknowledge}>
                  <CheckCheck /> Mark as reviewed
                </button>
              ) : (
                <span className="alert-reviewed-note">
                  <CheckCheck /> Reviewed {formatDateTime(alert.acknowledgedAt)} PHT (still active)
                </span>
              )}
            </div>
          )}
          <button type="button" className="inline-jump" onClick={onInspect}>
            {alert.type.startsWith("stock")
              ? "Inspect in Inventory"
              : "Inspect in Temperature History"}{" "}
            →
          </button>
        </div>
      </div>
    </article>
  );
}
