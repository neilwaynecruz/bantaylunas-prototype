import {
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  FilterX,
  MessageSquareText,
  Search,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { getAlertIcon } from "../components/alertIcon";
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
import type { AlertFamily, AlertRecord } from "../types";
import { formatDateTime } from "../utils/formatters";
import { paginate } from "../utils/pagination";

type TypeFilter = "all" | AlertFamily;
type AlertStatus = "active" | "resolved";
type StatusFilter = "all" | AlertStatus;

function getAlertStatus(alert: AlertRecord): AlertStatus {
  return alert.resolvedAt === null ? "active" : "resolved";
}

function matchesAlertSearch(alert: AlertRecord, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  const haystack = [
    alert.id,
    alert.title,
    alert.relatedTarget,
    alert.related,
    alert.message,
    alert.reviewNote ?? "",
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

export function AlertsPage() {
  const { data, dispatch, notify, navigateTo } = useAppState();
  const { search, type: typeFilter, status: statusFilter } = data.filters.alerts;
  const [page, setPage] = useState(1);

  const updateFilters = (patch: Partial<typeof data.filters.alerts>) => {
    dispatch({ type: "UPDATE_ALERT_FILTERS", patch });
    setPage(1);
  };

  const activeCount = getActiveAlerts(data).length;
  const resolvedCount = getResolvedAlerts(data).length;

  // The type filter is left out so each option can show how many alerts it would list.
  const alertsMatchingStatusAndSearch = useMemo(
    () =>
      data.alerts.filter(
        (alert) =>
          (statusFilter === "all" || getAlertStatus(alert) === statusFilter) &&
          matchesAlertSearch(alert, search),
      ),
    [data.alerts, statusFilter, search],
  );

  const typeCounts = useMemo(() => {
    const counts: Record<TypeFilter, number> = {
      all: alertsMatchingStatusAndSearch.length,
      temperature: 0,
      inventory: 0,
      connectivity: 0,
    };
    for (const alert of alertsMatchingStatusAndSearch) {
      counts[getAlertFamily(alert.type)]++;
    }
    return counts;
  }, [alertsMatchingStatusAndSearch]);

  const filteredAlerts = useMemo(
    () =>
      alertsMatchingStatusAndSearch
        .filter((alert) => typeFilter === "all" || getAlertFamily(alert.type) === typeFilter)
        .sort((a, b) => {
          // With "All" selected, active alerts are listed before resolved ones.
          const aOrder = getAlertStatus(a) === "active" ? 0 : 1;
          const bOrder = getAlertStatus(b) === "active" ? 0 : 1;
          if (statusFilter === "all" && aOrder !== bOrder) return aOrder - bOrder;
          return Date.parse(b.startedAt) - Date.parse(a.startedAt) || b.id.localeCompare(a.id);
        }),
    [alertsMatchingStatusAndSearch, typeFilter, statusFilter],
  );

  const pageSize = PAGE_SIZES.alerts;
  const {
    page: safePage,
    totalPages,
    pageItems: pageAlerts,
  } = paginate(filteredAlerts, page, pageSize);

  const statusOptions: Array<{ status: StatusFilter; label: string }> = [
    { status: "all", label: `All (${data.alerts.length})` },
    { status: "active", label: `Active (${activeCount})` },
    { status: "resolved", label: `Resolved (${resolvedCount})` },
  ];

  const hasFilters = Boolean(search.trim()) || typeFilter !== "all" || statusFilter !== "all";

  const handleClearFilters = () => {
    updateFilters({ search: "", type: "all", status: "all" });
  };

  const handleAcknowledge = (id: string, note?: string) => {
    dispatch({ type: "ACKNOWLEDGE_ALERT", id, note });
    const message = note?.trim()
      ? "Alert marked as reviewed with your note. Underlying condition remains active."
      : "Alert marked as reviewed. Underlying condition remains active.";
    notify(message, "info");
  };

  const handleInspect = (alert: AlertRecord) => {
    if (getAlertFamily(alert.type) === "inventory") {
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
            active alert as reviewed records staff awareness and optional review notes only;
            resolving the underlying temperature, connectivity, or stock condition automatically
            resolves the alert.
          </p>
        </div>
      </div>

      <section className="surface alerts-section">
        <div className="alert-toolbar">
          <div className="search-input alert-search-input">
            <Search />
            <input
              id="alerts-search"
              aria-label="Search alerts by ID, supply, or review note"
              placeholder="Search ID, supply, or note..."
              value={search}
              onChange={(event) => updateFilters({ search: event.target.value })}
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => updateFilters({ search: "" })}
                aria-label="Clear alert search"
              >
                <X />
              </button>
            )}
          </div>

          <div className="segmented" role="group" aria-label="Filter alert status">
            {statusOptions.map((option) => (
              <button
                key={option.status}
                type="button"
                className={statusFilter === option.status ? "is-active" : ""}
                aria-pressed={statusFilter === option.status}
                onClick={() => updateFilters({ status: option.status })}
              >
                {option.label}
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
                  onAcknowledge={(note) => handleAcknowledge(alert.id, note)}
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
            <p>There are no alert records matching the current search and filter selection.</p>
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
  onAcknowledge: (note?: string) => void;
  onInspect: () => void;
}) {
  const [isReviewing, setIsReviewing] = useState(false);
  const [noteDraft, setNoteDraft] = useState(alert.reviewNote ?? "");

  const isResolved = alert.resolvedAt !== null;
  const Icon = getAlertIcon(alert.type);
  const severity = getAlertSeverity(alert.type);

  const handleOpenComposer = () => {
    setNoteDraft(alert.reviewNote ?? "");
    setIsReviewing(true);
  };

  const handleSubmitReview = (event: FormEvent) => {
    event.preventDefault();
    onAcknowledge(noteDraft.trim() || undefined);
    setIsReviewing(false);
  };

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

        {alert.reviewNote && !isReviewing && (
          <div className="alert-staff-note">
            <MessageSquareText aria-hidden="true" />
            <span>
              <strong>Staff note:</strong> {alert.reviewNote}
            </span>
          </div>
        )}

        {isReviewing && !isResolved && (
          <form className="alert-review-form" onSubmit={handleSubmitReview}>
            <label htmlFor={`review-note-${alert.id}`} className="sr-only">
              Optional staff review note for {alert.id}
            </label>
            <input
              id={`review-note-${alert.id}`}
              type="text"
              maxLength={140}
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              placeholder="Optional note (e.g., Checked fridge door seal, compressor recovering)"
              autoFocus
            />
            <div className="alert-review-form__actions">
              <button
                type="button"
                className="button button--quiet button--compact"
                onClick={() => setIsReviewing(false)}
              >
                Cancel
              </button>
              <button type="submit" className="button button--primary button--compact">
                <CheckCheck /> {alert.acknowledgedAt ? "Save note" : "Confirm review"}
              </button>
            </div>
          </form>
        )}

        <div className="alert-item__footer">
          {alert.resolvedAt ? (
            <p className="resolution">
              <CheckCircle2 /> Issue resolved {formatDateTime(alert.resolvedAt)}
            </p>
          ) : (
            <div className="alert-item__actions">
              {!alert.acknowledgedAt ? (
                <button type="button" className="alert-ack-btn" onClick={handleOpenComposer}>
                  <CheckCheck /> Mark as reviewed
                </button>
              ) : (
                <div className="alert-reviewed-group">
                  <span className="alert-reviewed-note">
                    <CheckCheck /> Reviewed {formatDateTime(alert.acknowledgedAt)} PHT (still
                    active)
                  </span>
                  {!isReviewing && (
                    <button type="button" className="alert-note-edit" onClick={handleOpenComposer}>
                      {alert.reviewNote ? "Edit note" : "Add note"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          <button type="button" className="inline-jump" onClick={onInspect}>
            {getAlertFamily(alert.type) === "inventory"
              ? "Inspect in Inventory"
              : "Inspect in Temperature History"}{" "}
            →
          </button>
        </div>
      </div>
    </article>
  );
}
