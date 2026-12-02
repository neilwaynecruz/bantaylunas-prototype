// Prototype-only presentation drawer (Category B).
// Provides live simulation, custom temperature testing, dynamic inventory selection,
// connectivity controls, quick supply creation, and reliable demo reset.

import {
  AlertTriangle,
  Boxes,
  Clock3,
  History,
  PackagePlus,
  Pause,
  Play,
  PlugZap,
  RefreshCcw,
  Search,
  StepForward,
  Thermometer,
  X,
} from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  INVENTORY_CATEGORIES,
  INVENTORY_UNITS,
  OUTDATED_THRESHOLD_SECONDS,
  SCENARIO_TARGET_CODE,
} from "../constants/monitoring";
import { useDialogFocusTrap } from "../hooks/useDialogFocusTrap";
import {
  calculateUpdatedQuantity,
  generateNextItemCode,
  getStockStatus,
  getStockStatusTone,
  pluralizeUnit,
  STOCK_STATUS_LABELS,
  validateInventoryForm,
  type QuantityUpdateMode,
} from "../logic/inventory";
import { getScenarioStockQuantity } from "../logic/simulation";
import {
  getElapsedSeconds,
  getTemperatureStatus,
  isReadingOutdated,
  TEMPERATURE_STATUS_LABELS,
} from "../logic/temperature";
import { useAppState } from "../state/AppState";
import type { DateRangePreset, InventoryCategory, InventoryItem, SimulationMode } from "../types";
import { formatDateTime, formatElapsed } from "../utils/formatters";
import { StatusBadge } from "./StatusBadge";

function getSimulationStatusLabel(isRunning: boolean, hasStartedOnce: boolean): string {
  if (isRunning) return "Running (accelerated)";
  if (hasStartedOnce) return "Paused";

  return "Ready";
}

export function DemoControls({ onClose }: { onClose: () => void }) {
  const { data, dispatch, dispatchWithUndo, navigateTo, notify } = useAppState();
  const panelRef = useRef<HTMLElement>(null);
  useDialogFocusTrap(panelRef, onClose);

  const [hasStartedOnce, setHasStartedOnce] = useState(data.simulation.running);
  const [confirmReset, setConfirmReset] = useState(false);

  // Custom temperature controls
  const [customTempInput, setCustomTempInput] = useState("6.5");
  const [customTempError, setCustomTempError] = useState<string | null>(null);

  // Dynamic medical supply selector & custom stock adjustment
  const defaultSupply =
    data.inventory.find((item) => item.code === SCENARIO_TARGET_CODE) ?? data.inventory[0];
  const [selectedItemId, setSelectedItemId] = useState(defaultSupply?.id ?? "");
  const [supplySearch, setSupplySearch] = useState("");
  const [adjustMode, setAdjustMode] = useState<QuantityUpdateMode>("add");
  const [adjustAmount, setAdjustAmount] = useState("10");
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Flexible workflow tools (add supply form & history range)
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<InventoryCategory>("Medical Supply");
  const [newUnit, setNewUnit] = useState("Bottle");
  const [newQuantity, setNewQuantity] = useState("40");
  const [newMinimum, setNewMinimum] = useState("15");
  const [newErrors, setNewErrors] = useState<Record<string, string>>({});
  const [historyRange, setHistoryRange] = useState<DateRangePreset>("7d");

  const sortedInventory = useMemo(
    () => [...data.inventory].sort((a, b) => a.name.localeCompare(b.name)),
    [data.inventory],
  );

  const filteredSupplies = useMemo(() => {
    const query = supplySearch.trim().toLowerCase();
    if (!query) return sortedInventory;

    return sortedInventory.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query),
    );
  }, [sortedInventory, supplySearch]);

  const selectedItem =
    data.inventory.find((item) => item.id === selectedItemId) ??
    filteredSupplies[0] ??
    data.inventory[0] ??
    null;

  const latestReading = data.temperatures[data.temperatures.length - 1];
  const elapsedSeconds = latestReading
    ? getElapsedSeconds(latestReading.timestamp, data.currentDemoTime)
    : 0;
  const isOutdated = isReadingOutdated(
    data.deviceOnline,
    latestReading?.timestamp,
    data.currentDemoTime,
  );

  // Custom temperature preview
  const parsedCustomTemp = customTempInput.trim() === "" ? Number.NaN : Number(customTempInput);
  const isCustomTempValid =
    Number.isFinite(parsedCustomTemp) && parsedCustomTemp >= -10 && parsedCustomTemp <= 40;
  const customTempStatus = isCustomTempValid ? getTemperatureStatus(parsedCustomTemp) : null;

  // Custom stock adjustment preview
  const parsedAdjust = adjustAmount.trim() === "" ? Number.NaN : Number(adjustAmount);
  const isAdjustWholeNumber = Number.isInteger(parsedAdjust) && parsedAdjust >= 0;
  const previewQuantity =
    selectedItem && isAdjustWholeNumber
      ? calculateUpdatedQuantity(selectedItem.quantity, parsedAdjust, adjustMode)
      : null;
  const isPreviewValid = previewQuantity !== null && previewQuantity >= 0;
  const previewStockStatus =
    selectedItem && isPreviewValid
      ? getStockStatus({ quantity: previewQuantity, minimumStock: selectedItem.minimumStock })
      : null;

  const lowScenarioTarget = selectedItem
    ? getScenarioStockQuantity(selectedItem.minimumStock, "low")
    : null;
  const replenishScenarioTarget = selectedItem
    ? getScenarioStockQuantity(selectedItem.minimumStock, "replenish")
    : null;

  const handleToggleSimulation = (running: boolean) => {
    if (running) setHasStartedOnce(true);
    dispatch({ type: "SET_SIMULATION_RUNNING", running });
    notify(
      running
        ? "Live temperature simulation started (accelerated demo time)."
        : "Live temperature simulation paused.",
      "info",
    );
  };

  const applyTemperature = (temperature: number, mode: SimulationMode, message: string) => {
    if (!data.deviceOnline) {
      notify("Reconnect the simulated device before applying temperature values.", "error");
      return;
    }
    dispatchWithUndo(
      { type: "APPLY_TEMPERATURE", temperature, mode },
      `temperature change (${temperature.toFixed(1)}°C)`,
      message,
    );
  };

  const handleApplyCustomTemperature = (event: FormEvent) => {
    event.preventDefault();
    if (!data.deviceOnline) {
      setCustomTempError("Reconnect the device first.");
      return;
    }
    if (!isCustomTempValid) {
      setCustomTempError("Enter a temperature between -10°C and 40°C.");
      return;
    }

    setCustomTempError(null);
    const rounded = Math.round(parsedCustomTemp * 10) / 10;
    const status = getTemperatureStatus(rounded);
    const nextMode: SimulationMode =
      status === "above" ? "high" : status === "below" ? "low" : "normal";

    applyTemperature(
      rounded,
      nextMode,
      `Recorded ${rounded.toFixed(1)}°C (${TEMPERATURE_STATUS_LABELS[status]}).`,
    );
  };

  const handleSelectSupply = (nextId: string) => {
    setSelectedItemId(nextId);
    setAdjustError(null);
    if (adjustMode === "set") {
      const nextItem = data.inventory.find((item) => item.id === nextId);
      if (nextItem) setAdjustAmount(String(nextItem.quantity));
    }
  };

  const handleStockPreset = (scenario: "low" | "out" | "replenish") => {
    if (!selectedItem) return;

    const targetQty = getScenarioStockQuantity(selectedItem.minimumStock, scenario);
    if (targetQty === null) {
      notify(
        `${selectedItem.name} has a minimum stock of 0, so a positive low-stock quantity cannot be set.`,
        "info",
      );
      return;
    }

    if (selectedItem.quantity === targetQty) {
      notify(
        `${selectedItem.name} is already at ${targetQty} ${pluralizeUnit(targetQty, selectedItem.unit)}.`,
        "info",
      );
      return;
    }

    const unitLabel = pluralizeUnit(targetQty, selectedItem.unit);
    let message = `${selectedItem.name} replenished to ${targetQty} ${unitLabel}.`;
    if (scenario === "out") {
      message = `${selectedItem.name} set to 0 ${unitLabel} (Out of stock).`;
    } else if (scenario === "low") {
      message = `${selectedItem.name} set to ${targetQty} ${unitLabel} (Low stock).`;
    }

    dispatchWithUndo(
      { type: "INVENTORY_SCENARIO", itemId: selectedItem.id, scenario },
      `stock update on ${selectedItem.name}`,
      message,
    );
  };

  const handleCustomStockSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedItem) return;

    if (!adjustAmount.trim() || !isAdjustWholeNumber) {
      setAdjustError("Enter a whole number of 0 or more.");
      return;
    }
    if ((adjustMode === "add" || adjustMode === "reduce") && parsedAdjust === 0) {
      setAdjustError("Enter an amount greater than 0.");
      return;
    }
    if (!isPreviewValid || previewQuantity === null) {
      setAdjustError(`Stock cannot be negative. Maximum reduction is ${selectedItem.quantity}.`);
      return;
    }
    if (previewQuantity === selectedItem.quantity) {
      setAdjustError("Quantity is already at this value.");
      return;
    }

    setAdjustError(null);
    let reason: "Restocked" | "Dispensed" | "Physical count adjustment" =
      "Physical count adjustment";
    if (adjustMode === "add") reason = "Restocked";
    else if (adjustMode === "reduce") reason = "Dispensed";

    dispatchWithUndo(
      {
        type: "UPDATE_QUANTITY",
        id: selectedItem.id,
        quantity: previewQuantity,
        reason,
        note: "Presentation controls adjustment",
      },
      `stock update on ${selectedItem.name}`,
      `${selectedItem.name} updated to ${previewQuantity} ${pluralizeUnit(previewQuantity, selectedItem.unit)}.`,
    );
  };

  const handleQuickAddSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors = validateInventoryForm(
      { name: newName, quantity: newQuantity, minimum: newMinimum },
      data.inventory,
    );
    setNewErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const createdItem: InventoryItem = {
      id: `supply-${data.inventory.length + 1}-${Date.now()}`,
      code: generateNextItemCode(data.inventory, newCategory),
      name: newName.trim(),
      category: newCategory,
      unit: newUnit,
      quantity: Number(newQuantity),
      minimumStock: Number(newMinimum),
      updatedAt: data.currentDemoTime,
    };

    dispatch({ type: "SAVE_ITEM", item: createdItem });
    setSelectedItemId(createdItem.id);
    setNewName("");
    setNewErrors({});
    setShowAddForm(false);
    navigateTo("inventory", {
      inventorySearch: createdItem.code,
      stockStatus: "all",
      inventoryCategory: "all",
    });
    notify(`${createdItem.name} (${createdItem.code}) added to inventory.`);
    onClose();
  };

  const fillSampleNewSupply = () => {
    const baseName = "Dextrose 5% IV Fluid";
    const exists = data.inventory.some(
      (item) => item.name.toLowerCase() === baseName.toLowerCase(),
    );
    setNewName(exists ? `${baseName} (${data.inventory.length - 39})` : baseName);
    setNewCategory("Medical Supply");
    setNewUnit("Bottle");
    setNewQuantity("40");
    setNewMinimum("15");
    setNewErrors({});
  };

  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <aside
        ref={panelRef}
        className="demo-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-title"
      >
        <div className="demo-drawer__header">
          <div>
            <p className="eyebrow">Demonstration only</p>
            <h2 id="demo-title">Presentation controls</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close presentation controls"
          >
            <X />
          </button>
        </div>

        <div className="demo-notice">
          <AlertTriangle />
          <p>
            These controls are for prototype demonstrations only. They are separate from daily
            health center workflows and are not connected to real sensor hardware.
          </p>
        </div>

        {/* Live simulation engine */}
        <div className="demo-group">
          <h3>
            <Play /> Live simulation
          </h3>
          <div className="demo-sim-status">
            <div>
              <span>Simulated time</span>
              <strong>{formatDateTime(data.currentDemoTime)}</strong>
            </div>
            <div>
              <span>Status</span>
              <strong>{getSimulationStatusLabel(data.simulation.running, hasStartedOnce)}</strong>
            </div>
          </div>

          <div className="demo-options demo-options--split">
            {!data.simulation.running ? (
              <button
                type="button"
                className="demo-btn--accent"
                onClick={() => handleToggleSimulation(true)}
              >
                <Play /> {hasStartedOnce ? "Resume" : "Start"}
              </button>
            ) : (
              <button type="button" onClick={() => handleToggleSimulation(false)}>
                <Pause /> Pause
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                dispatch({ type: "SIMULATION_TICK" });
                notify("Simulated time advanced by 1 minute.", "info");
              }}
            >
              <StepForward /> Advance +1 min
            </button>
          </div>

          <div className="demo-speed">
            <label htmlFor="sim-speed">Demo playback speed</label>
            <select
              id="sim-speed"
              value={data.simulation.intervalMs}
              onChange={(event) =>
                dispatch({ type: "SET_SIMULATION_SPEED", intervalMs: Number(event.target.value) })
              }
            >
              <option value={3000}>1 simulated min every 3.0s</option>
              <option value={1500}>1 simulated min every 1.5s</option>
              <option value={5000}>1 simulated min every 5.0s</option>
            </select>
            <small>Actual sensor interval is 60 seconds; faster speed is for demos.</small>
          </div>
        </div>

        {/* Temperature presets + custom value */}
        <div className="demo-group">
          <h3>
            <Thermometer /> Temperature scenarios
          </h3>
          <div className="demo-options demo-options--split">
            <button
              type="button"
              onClick={() => {
                if (!data.deviceOnline) dispatch({ type: "SET_CONNECTION", online: true });
                else dispatch({ type: "APPLY_TEMPERATURE", temperature: 5.2, mode: "normal" });
                notify("Applied normal temperature (5.2°C).");
              }}
            >
              Normal · 5.2°C
            </button>
            <button
              type="button"
              disabled={!data.deviceOnline}
              onClick={() =>
                applyTemperature(9.2, "high", "Applied high temperature (9.2°C) — alert active.")
              }
            >
              High · 9.2°C
            </button>
            <button
              type="button"
              disabled={!data.deviceOnline}
              onClick={() =>
                applyTemperature(1.4, "low", "Applied low temperature (1.4°C) — alert active.")
              }
            >
              Low · 1.4°C
            </button>
            <button
              type="button"
              disabled={!data.deviceOnline}
              onClick={() =>
                applyTemperature(5.1, "normal", "Temperature returned to 5.1°C — issue resolved.")
              }
            >
              Recovery · 5.1°C
            </button>
          </div>

          <form className="demo-subcard" onSubmit={handleApplyCustomTemperature} noValidate>
            <div className="demo-subcard__head">
              <label htmlFor="demo-custom-temp">Custom temperature (°C)</label>
              {customTempStatus && (
                <StatusBadge tone={customTempStatus === "within" ? "success" : "critical"}>
                  {TEMPERATURE_STATUS_LABELS[customTempStatus]}
                </StatusBadge>
              )}
            </div>
            <div className="demo-inline-form">
              <input
                id="demo-custom-temp"
                type="number"
                step="0.1"
                min="-10"
                max="40"
                disabled={!data.deviceOnline}
                value={customTempInput}
                onChange={(event) => {
                  setCustomTempInput(event.target.value);
                  setCustomTempError(null);
                }}
                aria-invalid={Boolean(customTempError)}
              />
              <button
                type="submit"
                className="button button--primary button--compact"
                disabled={!data.deviceOnline}
              >
                Apply
              </button>
            </div>
            {customTempError && (
              <span className="field-error" role="alert">
                {customTempError}
              </span>
            )}
            {!data.deviceOnline && (
              <small>Reconnect the device to apply temperature scenarios.</small>
            )}
          </form>
        </div>

        {/* Dynamic inventory stock scenarios */}
        <div className="demo-group">
          <h3>
            <Boxes /> Inventory stock scenarios
          </h3>

          <div className="demo-supply-picker">
            <div className="demo-search-box">
              <Search />
              <input
                type="text"
                aria-label="Search medical supplies for demo"
                placeholder="Search any medical supply or ID..."
                value={supplySearch}
                onChange={(event) => {
                  const nextQuery = event.target.value;
                  setSupplySearch(nextQuery);
                  const lowered = nextQuery.trim().toLowerCase();
                  if (lowered) {
                    const firstMatch = sortedInventory.find(
                      (item) =>
                        item.name.toLowerCase().includes(lowered) ||
                        item.code.toLowerCase().includes(lowered) ||
                        item.category.toLowerCase().includes(lowered),
                    );
                    if (firstMatch) setSelectedItemId(firstMatch.id);
                  }
                }}
              />
            </div>

            <select
              aria-label="Selected medical supply"
              value={selectedItem?.id ?? ""}
              onChange={(event) => handleSelectSupply(event.target.value)}
            >
              {filteredSupplies.length > 0 ? (
                filteredSupplies.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.code}) — {item.quantity}
                  </option>
                ))
              ) : (
                <option value="">No matching supplies</option>
              )}
            </select>
          </div>

          {selectedItem && (
            <>
              <div className="demo-target demo-target--rich">
                <div className="demo-target__top">
                  <span>Selected medical supply · {selectedItem.code}</span>
                  <StatusBadge tone={getStockStatusTone(getStockStatus(selectedItem))}>
                    {STOCK_STATUS_LABELS[getStockStatus(selectedItem)]}
                  </StatusBadge>
                </div>
                <strong>{selectedItem.name}</strong>
                <div className="demo-target__meta">
                  <span>
                    {selectedItem.category} · {selectedItem.unit}
                  </span>
                  <span>
                    Stock: <strong>{selectedItem.quantity}</strong> / Min:{" "}
                    <strong>{selectedItem.minimumStock}</strong>
                  </span>
                </div>
              </div>

              <div className="demo-options">
                <button
                  type="button"
                  disabled={lowScenarioTarget === null}
                  onClick={() => handleStockPreset("low")}
                >
                  Set low stock
                  {lowScenarioTarget !== null ? ` (${lowScenarioTarget})` : " (N/A when min is 0)"}
                </button>
                <button type="button" onClick={() => handleStockPreset("out")}>
                  Set out of stock (0)
                </button>
                <button type="button" onClick={() => handleStockPreset("replenish")}>
                  Replenish stock ({replenishScenarioTarget})
                </button>
              </div>

              <form className="demo-subcard" onSubmit={handleCustomStockSubmit} noValidate>
                <span className="demo-subcard__label">Custom stock adjustment</span>
                <div
                  className="segmented segmented--compact segmented--full"
                  role="group"
                  aria-label="Custom stock mode"
                >
                  {(
                    [
                      ["add", "Add"],
                      ["reduce", "Reduce"],
                      ["set", "Set"],
                    ] as Array<[QuantityUpdateMode, string]>
                  ).map(([modeKey, label]) => (
                    <button
                      key={modeKey}
                      type="button"
                      className={adjustMode === modeKey ? "is-active" : ""}
                      aria-pressed={adjustMode === modeKey}
                      onClick={() => {
                        setAdjustMode(modeKey);
                        setAdjustError(null);
                        setAdjustAmount(modeKey === "set" ? String(selectedItem.quantity) : "10");
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="demo-inline-form">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    aria-label="Custom stock quantity"
                    value={adjustAmount}
                    onChange={(event) => {
                      setAdjustAmount(event.target.value);
                      setAdjustError(null);
                    }}
                    aria-invalid={Boolean(adjustError)}
                  />
                  <button type="submit" className="button button--primary button--compact">
                    Apply
                  </button>
                </div>

                <div className="demo-qty-preview" aria-live="polite">
                  <span>
                    {selectedItem.quantity} →{" "}
                    {isPreviewValid && previewQuantity !== null ? (
                      <strong>{previewQuantity}</strong>
                    ) : (
                      <strong className="qty-preview__invalid">Invalid</strong>
                    )}
                  </span>
                  {previewStockStatus && (
                    <StatusBadge tone={getStockStatusTone(previewStockStatus)}>
                      {STOCK_STATUS_LABELS[previewStockStatus]}
                    </StatusBadge>
                  )}
                </div>

                {adjustError && (
                  <span className="field-error" role="alert">
                    {adjustError}
                  </span>
                )}
              </form>
            </>
          )}
        </div>

        {/* Device connection scenarios */}
        <div className="demo-group">
          <h3>
            <PlugZap /> Device connection
          </h3>
          <div className="demo-options">
            <button
              type="button"
              disabled={!data.deviceOnline}
              onClick={() => {
                dispatch({ type: "SET_CONNECTION", online: false, jumpToOutdated: false });
                notify(
                  "Device disconnected. Advance time past 3 minutes to mark reading outdated.",
                  "info",
                );
              }}
            >
              Disconnect device (start timer)
            </button>
            <button
              type="button"
              disabled={!data.deviceOnline}
              onClick={() => {
                dispatch({ type: "SET_CONNECTION", online: false, jumpToOutdated: true });
                notify("Device disconnected — reading is now outdated (>3 min).", "info");
              }}
            >
              Disconnect &amp; mark outdated
            </button>
            {!data.deviceOnline && !isOutdated && (
              <button
                type="button"
                className="demo-btn--accent"
                onClick={() => {
                  dispatch({ type: "ADVANCE_TIME", seconds: OUTDATED_THRESHOLD_SECONDS + 30 });
                  notify(
                    "Simulated time advanced past 3 minutes — reading marked outdated.",
                    "info",
                  );
                }}
              >
                <Clock3 /> Advance +3 min 30s (trigger outdated)
              </button>
            )}
            <button
              type="button"
              disabled={data.deviceOnline}
              onClick={() => {
                dispatch({ type: "SET_CONNECTION", online: true });
                notify("Device reconnected — new reading received, issue resolved.");
              }}
            >
              Reconnect device
            </button>
          </div>
          {!data.deviceOnline && (
            <small>
              Last valid reading was {formatElapsed(elapsedSeconds)} (
              {isOutdated ? "outdated" : "still within 3-minute limit"}).
            </small>
          )}
        </div>

        {/* Flexible workflow shortcuts */}
        <div className="demo-group">
          <h3>
            <History /> Quick presentation tools
          </h3>

          <div className="demo-options">
            <button
              type="button"
              onClick={() => setShowAddForm((open) => !open)}
              aria-expanded={showAddForm}
            >
              <PackagePlus /> {showAddForm ? "Hide add supply form" : "Add medical supply"}
            </button>
          </div>

          {showAddForm && (
            <form className="demo-subcard" onSubmit={handleQuickAddSubmit} noValidate>
              <div className="demo-subcard__head">
                <span className="demo-subcard__label">New medical supply</span>
                <button type="button" className="inline-jump" onClick={fillSampleNewSupply}>
                  Fill sample
                </button>
              </div>
              <div className="demo-mini-field">
                <label htmlFor="demo-new-name">Supply name</label>
                <input
                  id="demo-new-name"
                  placeholder="e.g. Dextrose 5% IV Fluid"
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                />
                {newErrors.name && <span className="field-error">{newErrors.name}</span>}
              </div>
              <div className="demo-mini-grid">
                <div className="demo-mini-field">
                  <label htmlFor="demo-new-cat">Category</label>
                  <select
                    id="demo-new-cat"
                    value={newCategory}
                    onChange={(event) => setNewCategory(event.target.value as InventoryCategory)}
                  >
                    {INVENTORY_CATEGORIES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="demo-mini-field">
                  <label htmlFor="demo-new-unit">Unit</label>
                  <select
                    id="demo-new-unit"
                    value={newUnit}
                    onChange={(event) => setNewUnit(event.target.value)}
                  >
                    {INVENTORY_UNITS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="demo-mini-grid">
                <div className="demo-mini-field">
                  <label htmlFor="demo-new-qty">Quantity</label>
                  <input
                    id="demo-new-qty"
                    type="number"
                    min="0"
                    step="1"
                    value={newQuantity}
                    onChange={(event) => setNewQuantity(event.target.value)}
                  />
                  {newErrors.quantity && <span className="field-error">{newErrors.quantity}</span>}
                </div>
                <div className="demo-mini-field">
                  <label htmlFor="demo-new-min">Minimum</label>
                  <input
                    id="demo-new-min"
                    type="number"
                    min="0"
                    step="1"
                    value={newMinimum}
                    onChange={(event) => setNewMinimum(event.target.value)}
                  />
                  {newErrors.minimum && <span className="field-error">{newErrors.minimum}</span>}
                </div>
              </div>
              <button type="submit" className="button button--primary button--full button--compact">
                Add to inventory
              </button>
            </form>
          )}

          <div className="demo-subcard">
            <span className="demo-subcard__label">Explore temperature history</span>
            <div className="demo-inline-form">
              <select
                aria-label="History date range"
                value={historyRange}
                onChange={(event) => setHistoryRange(event.target.value as DateRangePreset)}
              >
                <option value="24h">Last 24 hours</option>
                <option value="3d">Last 3 days</option>
                <option value="7d">Last 7 days</option>
                <option value="today">Today</option>
              </select>
              <button
                type="button"
                className="button button--secondary button--compact"
                onClick={() => {
                  navigateTo("temperature", { tempRange: historyRange });
                  notify("Opened Temperature History.", "info");
                  onClose();
                }}
              >
                Open
              </button>
            </div>
          </div>
        </div>

        {/* Reliable Reset Demo */}
        <div className="demo-reset">
          {!confirmReset ? (
            <button
              type="button"
              className="button button--secondary button--full"
              onClick={() => setConfirmReset(true)}
            >
              <RefreshCcw /> Reset demo data
            </button>
          ) : (
            <div className="reset-confirm" role="alertdialog" aria-label="Confirm reset">
              <p>
                Remove all simulated changes and restore the original 40 supplies, 7-day temperature
                history, and 28 alerts?
              </p>
              <div>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="button button--danger"
                  onClick={() => {
                    dispatch({ type: "RESET" });
                    setHasStartedOnce(false);
                    setConfirmReset(false);
                    setSupplySearch("");
                    setAdjustError(null);
                    setCustomTempError(null);
                    setShowAddForm(false);
                    navigateTo("dashboard");
                    notify("Demo data restored to its starting state.");
                  }}
                >
                  Reset demo
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
