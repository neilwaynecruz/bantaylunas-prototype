import {
  ArrowDownUp,
  Boxes,
  Clock3,
  Download,
  Edit3,
  Eye,
  FilterX,
  PackageCheck,
  PackagePlus,
  Printer,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { HelpTip } from "../components/HelpTip";
import { DeleteSupplyModal } from "../components/inventory/DeleteSupplyModal";
import { InventoryDetailModal } from "../components/inventory/InventoryDetailModal";
import { StockQuantityModal } from "../components/inventory/StockQuantityModal";
import { SupplyFormModal } from "../components/inventory/SupplyFormModal";
import { Pagination } from "../components/Pagination";
import { StatusBadge } from "../components/StatusBadge";
import { INVENTORY_CATEGORIES, PAGE_SIZES, STORAGE_UNIT_NAME } from "../constants/monitoring";
import { getActiveAlerts } from "../logic/alerts";
import {
  getInventorySummary,
  getStockBarPercent,
  getStockStatus,
  getStockStatusTone,
  pluralizeUnit,
  STOCK_STATUS_LABELS,
} from "../logic/inventory";
import { useAppState } from "../state/AppState";
import type { InventoryCategory, InventoryItem, InventorySortBy, StockStatus } from "../types";
import { buildInventoryCsv, downloadCsvFile } from "../utils/export";
import { formatDateTime, getPhDateKey } from "../utils/formatters";

type InventoryModalState =
  | { mode: "add" }
  | { mode: "edit"; item: InventoryItem }
  | { mode: "quantity"; item: InventoryItem }
  | { mode: "details"; item: InventoryItem }
  | { mode: "delete"; item: InventoryItem };

export function InventoryPage() {
  const { data, dispatch, dispatchWithUndo, notify, navigateTo } = useAppState();
  const { search, status, category, sortBy, recentSearches } = data.filters.inventory;
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<InventoryModalState | null>(null);

  const updateFilters = (patch: Partial<typeof data.filters.inventory>) => {
    dispatch({ type: "UPDATE_INVENTORY_FILTERS", patch });
    setPage(1);
  };

  const rememberCurrentSearch = () => {
    if (search.trim().length >= 2) {
      dispatch({ type: "ADD_RECENT_SEARCH", term: search });
    }
  };

  const summary = useMemo(() => getInventorySummary(data.inventory), [data.inventory]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matching = data.inventory.filter((item) => {
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);
      const matchesStatus = status === "all" || getStockStatus(item) === status;
      const matchesCategory = category === "all" || item.category === category;
      return matchesSearch && matchesStatus && matchesCategory;
    });

    return [...matching].sort((a, b) => {
      if (sortBy === "name-asc") return a.name.localeCompare(b.name);
      if (sortBy === "name-desc") return b.name.localeCompare(a.name);
      if (sortBy === "qty-asc") return a.quantity - b.quantity || a.name.localeCompare(b.name);
      return b.quantity - a.quantity || a.name.localeCompare(b.name);
    });
  }, [data.inventory, search, status, category, sortBy]);

  const pageSize = PAGE_SIZES.inventory;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredItems, safePage, pageSize],
  );

  const activeExtraFilterCount =
    (category !== "all" ? 1 : 0) + (status !== "all" ? 1 : 0) + (sortBy !== "name-asc" ? 1 : 0);
  const hasFilters = Boolean(search) || activeExtraFilterCount > 0;

  const handleClearFilters = () => {
    updateFilters({ search: "", status: "all", category: "all", sortBy: "name-asc" });
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      notify("No inventory records match the current filter to export.", "info");
      return;
    }
    const csv = buildInventoryCsv(filteredItems);
    const dateStamp = getPhDateKey(data.currentDemoTime);
    downloadCsvFile(`bantaylunas-inventory-${dateStamp}.csv`, csv);
    notify(`Exported ${filteredItems.length} inventory records to CSV.`);
  };

  const handlePrintInventory = () => {
    window.print();
  };

  const currentActiveAlerts = useMemo(() => getActiveAlerts(data), [data]);

  return (
    <div className="page-stack">
      <div className="print-report-header">
        <div>
          <strong>BantayLunas — Medical Supply Inventory Report</strong>
          <p>
            Community Health Center · {filteredItems.length} supplies listed ({summary.low} low
            stock, {summary.out} out of stock)
          </p>
        </div>
        <div>
          <span>Generated: {formatDateTime(data.currentDemoTime)} PHT</span>
          <span>Illustrative prototype report</span>
        </div>
      </div>

      <header className="page-heading page-heading--action">
        <div>
          <p className="eyebrow">Community health center supply records</p>
          <h1>Inventory Management</h1>
          <p>
            Search, filter, and maintain stock quantities across medicines, vaccines, and general
            medical supplies.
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
            onClick={handlePrintInventory}
          >
            <Printer /> Print
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => setActiveModal({ mode: "add" })}
          >
            <PackagePlus /> Add medical supply
          </button>
        </div>
      </header>

      <div className="inventory-summary" role="group" aria-label="Quick stock status filters">
        <button
          type="button"
          className={`summary-filter-card ${status === "all" ? "is-selected" : ""}`}
          onClick={() => updateFilters({ status: "all" })}
        >
          <span>
            <Boxes /> Total registered
          </span>
          <strong>{summary.total}</strong>
          <small>All supply records</small>
        </button>
        <button
          type="button"
          className={`summary-filter-card ${status === "sufficient" ? "is-selected" : ""}`}
          onClick={() => updateFilters({ status: "sufficient" })}
        >
          <span>
            <PackageCheck /> Sufficient stock
          </span>
          <strong>{summary.sufficient}</strong>
          <small>Above minimum level</small>
        </button>
        <button
          type="button"
          className={`summary-filter-card is-warning ${status === "low" ? "is-selected" : ""}`}
          onClick={() => updateFilters({ status: "low" })}
        >
          <span>Low stock</span>
          <strong>{summary.low}</strong>
          <small>At or below minimum</small>
        </button>
        <button
          type="button"
          className={`summary-filter-card is-critical ${status === "out" ? "is-selected" : ""}`}
          onClick={() => updateFilters({ status: "out" })}
        >
          <span>Out of stock</span>
          <strong>{summary.out}</strong>
          <small>Zero available</small>
        </button>
      </div>

      <section className="surface inventory-section" aria-labelledby="inventory-table-heading">
        <div className="inventory-toolbar inventory-toolbar--rich">
          <div className="inventory-search-row">
            <div className="search-input">
              <Search />
              <input
                id="inventory-search"
                aria-label="Search by supply name or item ID"
                placeholder="Search name or ID (press / to focus)"
                value={search}
                onChange={(event) => updateFilters({ search: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Enter") rememberCurrentSearch();
                }}
                onBlur={rememberCurrentSearch}
              />
              {search && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => updateFilters({ search: "" })}
                  aria-label="Clear search"
                >
                  <X />
                </button>
              )}
            </div>

            <button
              type="button"
              className={`button button--secondary mobile-filter-toggle ${mobileFiltersOpen || activeExtraFilterCount > 0 ? "is-active" : ""}`}
              onClick={() => setMobileFiltersOpen((open) => !open)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="inventory-filter-controls"
            >
              <SlidersHorizontal />
              Filters
              {activeExtraFilterCount > 0 && (
                <span className="filter-badge">{activeExtraFilterCount}</span>
              )}
            </button>
          </div>

          <div
            id="inventory-filter-controls"
            className={`inventory-filter-group ${mobileFiltersOpen ? "is-open" : ""}`}
          >
            <div className="select-with-icon">
              <Tag />
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(event) =>
                  updateFilters({ category: event.target.value as "all" | InventoryCategory })
                }
              >
                <option value="all">All categories</option>
                {INVENTORY_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="select-with-icon">
              <SlidersHorizontal />
              <select
                aria-label="Filter by stock status"
                value={status}
                onChange={(event) =>
                  updateFilters({ status: event.target.value as "all" | StockStatus })
                }
              >
                <option value="all">All stock statuses</option>
                <option value="sufficient">Sufficient stock</option>
                <option value="low">Low stock</option>
                <option value="out">Out of stock</option>
              </select>
            </div>

            <div className="select-with-icon">
              <ArrowDownUp />
              <select
                aria-label="Sort supplies"
                value={sortBy}
                onChange={(event) =>
                  updateFilters({ sortBy: event.target.value as InventorySortBy })
                }
              >
                <option value="name-asc">Name (A–Z)</option>
                <option value="name-desc">Name (Z–A)</option>
                <option value="qty-asc">Quantity (Low to High)</option>
                <option value="qty-desc">Quantity (High to Low)</option>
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
          </div>
        </div>

        {recentSearches.length > 0 && (
          <div className="recent-searches" aria-label="Recent searches">
            <span className="recent-searches__label">
              <Clock3 /> Recent:
            </span>
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                className={`recent-chip ${search.toLowerCase() === term.toLowerCase() ? "is-active" : ""}`}
                onClick={() => updateFilters({ search: term })}
              >
                {term}
              </button>
            ))}
            <button
              type="button"
              className="recent-searches__clear"
              onClick={() => dispatch({ type: "CLEAR_RECENT_SEARCHES" })}
            >
              Clear
            </button>
          </div>
        )}

        <div className="inventory-meta-bar">
          <span className="result-count">
            {filteredItems.length} {filteredItems.length === 1 ? "supply" : "supplies"} matched
            {filteredItems.length !== summary.total ? ` of ${summary.total}` : ""}
          </span>
          <span className="storage-context-note">
            General inventory (separate from {STORAGE_UNIT_NAME} refrigerated monitoring).
          </span>
        </div>

        <h2 id="inventory-table-heading" className="sr-only">
          Medical supplies
        </h2>

        {summary.total === 0 ? (
          <div className="empty-state">
            <Boxes />
            <h3>No medical supplies registered</h3>
            <p>
              Add your first medicine, vaccine, or supply record to begin tracking stock levels.
            </p>
            <button
              type="button"
              className="button button--primary"
              onClick={() => setActiveModal({ mode: "add" })}
            >
              <PackagePlus /> Add medical supply
            </button>
          </div>
        ) : pageItems.length > 0 ? (
          <>
            <div className="table-wrap desktop-inventory">
              <table>
                <thead>
                  <tr>
                    <th>Item ID</th>
                    <th>Medical supply</th>
                    <th>Category</th>
                    <th>Available</th>
                    <th>
                      <span className="inline-help-row">
                        Minimum
                        <HelpTip
                          label="About minimum stock level"
                          title="Minimum stock level"
                          body="Reorder limit for this item. Stock at or below this number is marked Low stock; zero is marked Out of stock."
                        />
                      </span>
                    </th>
                    <th>Stock status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item) => {
                    const itemStatus = getStockStatus(item);
                    const fillPercent = getStockBarPercent(item);
                    return (
                      <tr key={item.id}>
                        <td>
                          <span className="code-pill">{item.code}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="table-name-btn"
                            onClick={() => {
                              rememberCurrentSearch();
                              setActiveModal({ mode: "details", item });
                            }}
                          >
                            <strong>{item.name}</strong>
                          </button>
                        </td>
                        <td>{item.category}</td>
                        <td className="number">
                          <div className="stock-qty-cell">
                            <span>
                              <strong>{item.quantity}</strong>{" "}
                              <span className="unit-inline">
                                {pluralizeUnit(item.quantity, item.unit)}
                              </span>
                            </span>
                            <span className="stock-bar" aria-hidden="true">
                              <span
                                className={`stock-bar__fill stock-bar__fill--${itemStatus}`}
                                style={{ width: `${fillPercent}%` }}
                              />
                            </span>
                          </div>
                        </td>
                        <td className="number">{item.minimumStock}</td>
                        <td>
                          <StatusBadge tone={getStockStatusTone(itemStatus)}>
                            {STOCK_STATUS_LABELS[itemStatus]}
                          </StatusBadge>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              onClick={() => setActiveModal({ mode: "quantity", item })}
                            >
                              Update stock
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveModal({ mode: "details", item })}
                              aria-label={`View details for ${item.name}`}
                              title="View details"
                            >
                              <Eye />
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveModal({ mode: "edit", item })}
                              aria-label={`Edit ${item.name}`}
                              title="Edit record"
                            >
                              <Edit3 />
                            </button>
                            <button
                              type="button"
                              className="row-action-danger"
                              onClick={() => setActiveModal({ mode: "delete", item })}
                              aria-label={`Delete ${item.name}`}
                              title="Delete record"
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mobile-inventory">
              {pageItems.map((item) => {
                const itemStatus = getStockStatus(item);
                const fillPercent = getStockBarPercent(item);
                return (
                  <article key={item.id}>
                    <div className="mobile-inventory__head">
                      <div>
                        <span className="item-code">
                          {item.code} · {item.category}
                        </span>
                        <strong>{item.name}</strong>
                      </div>
                      <StatusBadge tone={getStockStatusTone(itemStatus)}>
                        {STOCK_STATUS_LABELS[itemStatus]}
                      </StatusBadge>
                    </div>
                    <dl>
                      <div>
                        <dt>Available</dt>
                        <dd>
                          {item.quantity} {pluralizeUnit(item.quantity, item.unit)}
                        </dd>
                      </div>
                      <div>
                        <dt>Minimum level</dt>
                        <dd>
                          {item.minimumStock} {pluralizeUnit(item.minimumStock, item.unit)}
                        </dd>
                      </div>
                    </dl>
                    <div className="stock-bar stock-bar--card" aria-hidden="true">
                      <span
                        className={`stock-bar__fill stock-bar__fill--${itemStatus}`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                    <div className="mobile-inventory__actions">
                      <button
                        type="button"
                        onClick={() => setActiveModal({ mode: "quantity", item })}
                      >
                        Update stock
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveModal({ mode: "details", item })}
                      >
                        <Eye /> Details
                      </button>
                      <button type="button" onClick={() => setActiveModal({ mode: "edit", item })}>
                        <Edit3 /> Edit
                      </button>
                      <button
                        type="button"
                        className="row-action-danger"
                        onClick={() => setActiveModal({ mode: "delete", item })}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredItems.length}
              pageSize={pageSize}
              itemLabel="supplies"
              onPageChange={setPage}
            />
          </>
        ) : (
          <div className="empty-state">
            <FilterX />
            <h3>No supplies match the current filters</h3>
            <p>Try another supply name, item identifier, category, or clear active filters.</p>
            <button type="button" className="button button--secondary" onClick={handleClearFilters}>
              Clear all filters
            </button>
          </div>
        )}
      </section>

      {activeModal?.mode === "details" && (
        <InventoryDetailModal
          item={activeModal.item}
          activeAlert={
            currentActiveAlerts.find((alert) => alert.relatedItemId === activeModal.item.id) ?? null
          }
          movements={data.stockMovements.filter(
            (movement) => movement.itemId === activeModal.item.id,
          )}
          onClose={() => setActiveModal(null)}
          onUpdateQuantity={() => setActiveModal({ mode: "quantity", item: activeModal.item })}
          onEdit={() => setActiveModal({ mode: "edit", item: activeModal.item })}
          onDelete={() => setActiveModal({ mode: "delete", item: activeModal.item })}
          onViewAlert={() => {
            setActiveModal(null);
            navigateTo("alerts", {
              alertStatus: "active",
              alertType: "inventory",
              fromPage: "inventory",
              returnLabel: "Back to Inventory Management",
            });
          }}
        />
      )}

      {activeModal?.mode === "delete" && (
        <DeleteSupplyModal
          item={activeModal.item}
          onClose={() => setActiveModal(null)}
          onConfirmDelete={(id) => {
            const removedName = activeModal.item.name;
            dispatchWithUndo(
              { type: "DELETE_ITEM", id },
              `deletion of ${removedName}`,
              `Deleted ${removedName} from inventory.`,
            );
            setActiveModal(null);
          }}
        />
      )}

      {activeModal && (activeModal.mode === "add" || activeModal.mode === "edit") && (
        <SupplyFormModal
          mode={activeModal.mode}
          existingItem={activeModal.mode === "edit" ? activeModal.item : null}
          items={data.inventory}
          onClose={() => setActiveModal(null)}
          onSave={(item, message) => {
            dispatchWithUndo(
              { type: "SAVE_ITEM", item },
              activeModal.mode === "edit" ? `edit of ${item.name}` : `adding ${item.name}`,
              message,
            );
            setActiveModal(null);
          }}
        />
      )}

      {activeModal?.mode === "quantity" && (
        <StockQuantityModal
          item={activeModal.item}
          onClose={() => setActiveModal(null)}
          onConfirm={(id, nextQuantity, reason, note) => {
            dispatchWithUndo(
              { type: "UPDATE_QUANTITY", id, quantity: nextQuantity, reason, note },
              `stock update on ${activeModal.item.name}`,
              `Stock updated (${reason}).`,
            );
            setActiveModal(null);
          }}
        />
      )}
    </div>
  );
}
