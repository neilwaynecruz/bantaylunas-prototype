import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SIMULATION_INTERVAL_OPTIONS_MS } from "../constants/monitoring";
import { createSeedData } from "../data/seedData";
import { syncAlerts } from "../logic/alerts";
import { isValidQuantity } from "../logic/inventory";
import {
  computeNextSimulatedTemperature,
  getScenarioStockQuantity,
  NORMAL_DEMO_TEMPERATURE,
} from "../logic/simulation";
import {
  getTemperatureStatus,
  isTemperatureInputInRange,
  isValidMonitoringSettings,
  isValidTemperature,
  roundTemperature,
} from "../logic/temperature";
import type {
  AppAction,
  AppData,
  InventoryItem,
  NavigationIntent,
  PageId,
  ReturnContext,
  StockMovementReason,
  StockMovementRecord,
  TemperatureRecord,
  TemperatureSource,
  Toast,
  UndoSnapshot,
} from "../types";
import { addSecondsPh } from "../utils/formatters";
import { loadPersistedDemoState, savePersistedDemoState } from "./storage";

// Staff actions move the demo clock forward a little, so every event gets its own timestamp
// and the logs stay in chronological order.
const STAFF_ACTION_SECONDS = 15;

type FilterGroups = AppData["filters"];

function updateFilters<K extends keyof FilterGroups>(
  data: AppData,
  group: K,
  patch: Partial<FilterGroups[K]>,
): AppData {
  return {
    ...data,
    filters: { ...data.filters, [group]: { ...data.filters[group], ...patch } },
  };
}

function createTemperatureRecord(
  count: number,
  timestamp: string,
  temperature: number,
  monitoring: AppData["monitoring"],
  source: TemperatureSource = "Simulated sensor",
  note?: string,
): TemperatureRecord {
  const rounded = roundTemperature(temperature);
  const trimmedNote = note?.trim();

  return {
    id: `temp-${count + 1}-${Date.parse(timestamp)}`,
    timestamp,
    temperature: rounded,
    ...(source === "Simulated sensor" ? { intervalSeconds: monitoring.intervalSeconds } : {}),
    status: getTemperatureStatus(rounded, monitoring.min, monitoring.max),
    source,
    ...(trimmedNote ? { note: trimmedNote } : {}),
  };
}

function createStockMovement(
  item: InventoryItem,
  previousQuantity: number,
  newQuantity: number,
  reason: StockMovementReason,
  recordedAt: string,
  note?: string,
): StockMovementRecord {
  const trimmedNote = note?.trim();

  // No randomness, so the reducer stays pure. Every stock action moves the demo clock
  // forward, so one item never gets two movements with the same timestamp.
  return {
    id: `mov-${item.id}-${Date.parse(recordedAt)}`,
    itemId: item.id,
    itemCode: item.code,
    itemName: item.name,
    previousQuantity,
    newQuantity,
    change: newQuantity - previousQuantity,
    unit: item.unit,
    reason,
    ...(trimmedNote ? { note: trimmedNote } : {}),
    recordedAt,
  };
}

function captureSnapshot(data: AppData, label: string): UndoSnapshot {
  return {
    label,
    deviceOnline: data.deviceOnline,
    currentDemoTime: data.currentDemoTime,
    disconnectedAt: data.disconnectedAt,
    temperatures: data.temperatures.map((record) => ({ ...record })),
    inventory: data.inventory.map((item) => ({ ...item })),
    stockMovements: data.stockMovements.map((movement) => ({ ...movement })),
    alerts: data.alerts.map((alert) => ({ ...alert })),
    nextAlertSeq: data.nextAlertSeq,
  };
}

export function appReducer(data: AppData, action: AppAction): AppData {
  switch (action.type) {
    case "LOGIN":
      return { ...data, isAuthenticated: true, page: "dashboard" };

    case "LOGOUT":
      return {
        ...data,
        isAuthenticated: false,
        page: "dashboard",
        simulation: { ...data.simulation, running: false },
      };

    case "NAVIGATE":
      return { ...data, page: action.page };

    case "SAVE_ITEM": {
      if (!isValidQuantity(action.item.quantity) || !isValidQuantity(action.item.minimumStock)) {
        return data;
      }

      const eventTime = addSecondsPh(data.currentDemoTime, STAFF_ACTION_SECONDS);
      const savedItem: InventoryItem = { ...action.item, updatedAt: eventTime };
      const existingItem = data.inventory.find((item) => item.id === savedItem.id);
      const inventory = existingItem
        ? data.inventory.map((item) => (item.id === savedItem.id ? savedItem : item))
        : [...data.inventory, savedItem];

      let stockMovements = data.stockMovements;
      if (!existingItem) {
        const movement = createStockMovement(
          savedItem,
          0,
          savedItem.quantity,
          "Initial record",
          eventTime,
          "Added supply record",
        );
        stockMovements = [movement, ...data.stockMovements];
      } else if (existingItem.quantity !== savedItem.quantity) {
        const movement = createStockMovement(
          savedItem,
          existingItem.quantity,
          savedItem.quantity,
          "Physical count adjustment",
          eventTime,
          "Updated during record edit",
        );
        stockMovements = [movement, ...data.stockMovements];
      }

      return syncAlerts(
        { ...data, currentDemoTime: eventTime, inventory, stockMovements },
        eventTime,
      );
    }

    case "DELETE_ITEM": {
      const target = data.inventory.find((item) => item.id === action.id);
      if (!target) return data;

      const eventTime = addSecondsPh(data.currentDemoTime, STAFF_ACTION_SECONDS);
      const inventory = data.inventory.filter((item) => item.id !== action.id);

      // Reconciling alerts resolves any open stock warning tied to the removed record.
      return syncAlerts({ ...data, currentDemoTime: eventTime, inventory }, eventTime);
    }

    case "UPDATE_QUANTITY": {
      const target = data.inventory.find((item) => item.id === action.id);
      if (!target || !isValidQuantity(action.quantity)) return data;

      const eventTime = addSecondsPh(data.currentDemoTime, STAFF_ACTION_SECONDS);
      const inventory = data.inventory.map((item) =>
        item.id === action.id ? { ...item, quantity: action.quantity, updatedAt: eventTime } : item,
      );
      const movement = createStockMovement(
        target,
        target.quantity,
        action.quantity,
        action.reason,
        eventTime,
        action.note,
      );

      return syncAlerts(
        {
          ...data,
          currentDemoTime: eventTime,
          inventory,
          stockMovements: [movement, ...data.stockMovements],
        },
        eventTime,
      );
    }

    case "APPLY_TEMPERATURE": {
      if (!data.deviceOnline || !isValidTemperature(action.temperature)) return data;

      const eventTime = addSecondsPh(data.currentDemoTime, data.monitoring.intervalSeconds);
      const record = createTemperatureRecord(
        data.temperatures.length,
        eventTime,
        action.temperature,
        data.monitoring,
      );

      return syncAlerts(
        {
          ...data,
          currentDemoTime: eventTime,
          simulation: action.mode ? { ...data.simulation, mode: action.mode } : data.simulation,
          temperatures: [...data.temperatures, record],
        },
        eventTime,
      );
    }

    case "RECORD_MANUAL_TEMPERATURE": {
      if (!isTemperatureInputInRange(action.temperature)) return data;

      // A manual reading never changes deviceOnline: it backs up the sensor, it does not replace it.
      const eventTime = addSecondsPh(data.currentDemoTime, STAFF_ACTION_SECONDS);
      const record = createTemperatureRecord(
        data.temperatures.length,
        eventTime,
        action.temperature,
        data.monitoring,
        "Manual reading",
        action.note,
      );

      return syncAlerts(
        {
          ...data,
          currentDemoTime: eventTime,
          temperatures: [...data.temperatures, record],
        },
        eventTime,
      );
    }

    case "SAVE_MONITORING": {
      if (!isValidMonitoringSettings(action.settings)) return data;
      const monitoring = { ...action.settings };
      const temperatures = data.temperatures.map((record) => ({
        ...record,
        status: getTemperatureStatus(record.temperature, monitoring.min, monitoring.max),
      }));
      return syncAlerts({ ...data, monitoring, temperatures }, data.currentDemoTime);
    }

    case "SIMULATION_TICK": {
      const nextTime = addSecondsPh(data.currentDemoTime, data.monitoring.intervalSeconds);

      // While disconnected, advance the simulated clock without inventing readings.
      if (!data.deviceOnline) {
        return syncAlerts({ ...data, currentDemoTime: nextTime }, nextTime);
      }

      const previousTemperature =
        data.temperatures[data.temperatures.length - 1]?.temperature ?? NORMAL_DEMO_TEMPERATURE;
      const nextTemperature = computeNextSimulatedTemperature(
        previousTemperature,
        data.simulation.mode,
        data.temperatures.length + 1,
        data.monitoring,
      );
      const record = createTemperatureRecord(
        data.temperatures.length,
        nextTime,
        nextTemperature,
        data.monitoring,
      );

      return syncAlerts(
        {
          ...data,
          currentDemoTime: nextTime,
          temperatures: [...data.temperatures, record],
        },
        nextTime,
      );
    }

    case "ADVANCE_TIME": {
      const nextTime = addSecondsPh(data.currentDemoTime, Math.max(1, action.seconds));
      return syncAlerts({ ...data, currentDemoTime: nextTime }, nextTime);
    }

    case "SET_SIMULATION_RUNNING":
      return {
        ...data,
        simulation: { ...data.simulation, running: action.running },
      };

    case "SET_SIMULATION_SPEED":
      if (!SIMULATION_INTERVAL_OPTIONS_MS.includes(action.intervalMs)) return data;
      return {
        ...data,
        simulation: { ...data.simulation, intervalMs: action.intervalMs },
      };

    case "SET_CONNECTION": {
      if (action.online) {
        if (data.deviceOnline) return data;

        const reconnectTime = addSecondsPh(data.currentDemoTime, data.monitoring.intervalSeconds);
        const record = createTemperatureRecord(
          data.temperatures.length,
          reconnectTime,
          roundTemperature((data.monitoring.min + data.monitoring.max) / 2),
          data.monitoring,
        );

        return syncAlerts(
          {
            ...data,
            deviceOnline: true,
            disconnectedAt: null,
            currentDemoTime: reconnectTime,
            simulation: { ...data.simulation, mode: "normal" },
            temperatures: [...data.temperatures, record],
          },
          reconnectTime,
        );
      }

      if (!data.deviceOnline) return data;

      const disconnectedAt = data.currentDemoTime;
      const shouldJumpPastThreshold = action.jumpToOutdated !== false;
      const eventTime = shouldJumpPastThreshold
        ? addSecondsPh(disconnectedAt, data.monitoring.intervalSeconds * 4)
        : disconnectedAt;

      return syncAlerts(
        {
          ...data,
          deviceOnline: false,
          disconnectedAt,
          currentDemoTime: eventTime,
        },
        eventTime,
      );
    }

    case "ACKNOWLEDGE_ALERT": {
      const trimmedNote = action.note?.trim();
      const alerts = data.alerts.map((alert) => {
        if (alert.id !== action.id) return alert;

        return {
          ...alert,
          acknowledgedAt: alert.acknowledgedAt ?? data.currentDemoTime,
          reviewNote: trimmedNote || alert.reviewNote,
        };
      });
      return { ...data, alerts };
    }

    case "INVENTORY_SCENARIO": {
      const target = data.inventory.find((item) => item.id === action.itemId);
      if (!target) return data;

      const nextQuantity = getScenarioStockQuantity(target, action.scenario);
      if (nextQuantity === null || nextQuantity === target.quantity) return data;

      const eventTime = addSecondsPh(data.currentDemoTime, STAFF_ACTION_SECONDS);
      const inventory = data.inventory.map((item) =>
        item.id === target.id ? { ...item, quantity: nextQuantity, updatedAt: eventTime } : item,
      );
      // The reason follows the real direction, e.g. "Set low stock" on an empty item is a restock.
      const reason: StockMovementReason =
        nextQuantity > target.quantity ? "Restocked" : "Dispensed";
      const movement = createStockMovement(
        target,
        target.quantity,
        nextQuantity,
        reason,
        eventTime,
        "Demonstration scenario",
      );

      return syncAlerts(
        {
          ...data,
          currentDemoTime: eventTime,
          inventory,
          stockMovements: [movement, ...data.stockMovements],
        },
        eventTime,
      );
    }

    case "UPDATE_INVENTORY_FILTERS":
      return updateFilters(data, "inventory", action.patch);

    case "ADD_RECENT_SEARCH": {
      const trimmed = action.term.trim();
      if (trimmed.length < 2) return data;
      const otherSearches = data.filters.inventory.recentSearches.filter(
        (entry) => entry.toLowerCase() !== trimmed.toLowerCase(),
      );
      return updateFilters(data, "inventory", {
        recentSearches: [trimmed, ...otherSearches].slice(0, 4),
      });
    }

    case "CLEAR_RECENT_SEARCHES":
      return updateFilters(data, "inventory", { recentSearches: [] });

    case "UPDATE_TEMPERATURE_FILTERS":
      return updateFilters(data, "temperature", action.patch);

    case "UPDATE_ALERT_FILTERS":
      return updateFilters(data, "alerts", action.patch);

    case "TOGGLE_SIDEBAR":
      return {
        ...data,
        preferences: {
          ...data.preferences,
          sidebarCollapsed: !data.preferences.sidebarCollapsed,
        },
      };

    case "RESTORE_UNDO":
      return {
        ...data,
        deviceOnline: action.snapshot.deviceOnline,
        currentDemoTime: action.snapshot.currentDemoTime,
        disconnectedAt: action.snapshot.disconnectedAt,
        temperatures: action.snapshot.temperatures,
        inventory: action.snapshot.inventory,
        stockMovements: action.snapshot.stockMovements,
        alerts: action.snapshot.alerts,
        nextAlertSeq: action.snapshot.nextAlertSeq,
      };

    case "RESET": {
      const fresh = createSeedData(data.isAuthenticated);
      return {
        ...fresh,
        preferences: data.preferences,
      };
    }
  }
}

interface AppContextValue {
  data: AppData;
  dispatch: React.Dispatch<AppAction>;
  dispatchWithUndo: (action: AppAction, undoLabel: string, toastMessage: string) => void;
  undoLastAction: () => void;
  canUndo: boolean;
  toast: Toast | null;
  notify: (message: string, tone?: Toast["tone"], options?: { canUndo?: boolean }) => void;
  returnContext: ReturnContext | null;
  clearReturnContext: () => void;
  navigateTo: (page: PageId, intent?: NavigationRequest) => void;
}

type NavigationRequest = Omit<NavigationIntent, "nonce">;

// Fields a link leaves undefined must keep their current filter value, not be cleared.
function withoutUndefined<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

// Links such as the dashboard's "low stock" card open a page with filters already applied.
function getNavigationFilterAction(page: PageId, intent: NavigationRequest): AppAction | null {
  if (page === "inventory") {
    return {
      type: "UPDATE_INVENTORY_FILTERS",
      patch: withoutUndefined({
        status: intent.stockStatus,
        search: intent.inventorySearch,
        category: intent.inventoryCategory,
      }),
    };
  }

  if (page === "temperature" && intent.tempRange) {
    return {
      type: "UPDATE_TEMPERATURE_FILTERS",
      patch: { preset: intent.tempRange, status: "all" },
    };
  }

  if (page === "alerts") {
    return {
      type: "UPDATE_ALERT_FILTERS",
      patch: withoutUndefined({ status: intent.alertStatus, type: intent.alertType }),
    };
  }

  return null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(appReducer, undefined, loadPersistedDemoState);
  const [toast, setToast] = useState<Toast | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [returnContext, setReturnContext] = useState<ReturnContext | null>(null);
  const toastCounterRef = useRef(1);
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Debounce localStorage writes slightly to avoid redundant serialization on rapid actions.
  useEffect(() => {
    const saveTimer = window.setTimeout(() => {
      savePersistedDemoState(data);
    }, 180);
    return () => window.clearTimeout(saveTimer);
  }, [data]);

  useEffect(() => {
    if (!data.isAuthenticated || !data.simulation.running) return;

    const timerId = window.setInterval(() => {
      dispatch({ type: "SIMULATION_TICK" });
    }, data.simulation.intervalMs);

    return () => window.clearInterval(timerId);
  }, [data.isAuthenticated, data.simulation.running, data.simulation.intervalMs]);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.canUndo ? 5500 : 3600;
    const timeoutId = window.setTimeout(() => setToast(null), duration);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const notify = useCallback(
    (message: string, tone: Toast["tone"] = "success", options?: { canUndo?: boolean }) => {
      setToast({ id: toastCounterRef.current++, message, tone, canUndo: options?.canUndo });
    },
    [],
  );

  const safeDispatch: React.Dispatch<AppAction> = useCallback((action) => {
    if (action.type === "RESET" || action.type === "LOGOUT" || action.type === "SAVE_MONITORING") {
      setUndoSnapshot(null);
      setReturnContext(null);
    }
    dispatch(action);
  }, []);

  const dispatchWithUndo = useCallback(
    (action: AppAction, undoLabel: string, toastMessage: string) => {
      setUndoSnapshot(captureSnapshot(dataRef.current, undoLabel));
      dispatch(action);
      notify(toastMessage, "success", { canUndo: true });
    },
    [notify],
  );

  const undoLastAction = useCallback(() => {
    if (!undoSnapshot) return;
    dispatch({ type: "RESTORE_UNDO", snapshot: undoSnapshot });
    const undoneLabel = undoSnapshot.label;
    setUndoSnapshot(null);
    notify(`Undid: ${undoneLabel}.`, "info");
  }, [undoSnapshot, notify]);

  const navigateTo = useCallback((page: PageId, intent?: NavigationRequest) => {
    const filterAction = intent ? getNavigationFilterAction(page, intent) : null;
    if (filterAction) dispatch(filterAction);

    if (intent?.fromPage && intent.returnLabel) {
      setReturnContext({ fromPage: intent.fromPage, label: intent.returnLabel });
    } else {
      setReturnContext(null);
    }

    dispatch({ type: "NAVIGATE", page });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const clearReturnContext = useCallback(() => setReturnContext(null), []);

  const value = useMemo(
    () => ({
      data,
      dispatch: safeDispatch,
      dispatchWithUndo,
      undoLastAction,
      canUndo: undoSnapshot !== null,
      toast,
      notify,
      returnContext,
      clearReturnContext,
      navigateTo,
    }),
    [
      data,
      safeDispatch,
      dispatchWithUndo,
      undoLastAction,
      undoSnapshot,
      toast,
      notify,
      returnContext,
      clearReturnContext,
      navigateTo,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return context;
}
