export type PageId = "dashboard" | "temperature" | "inventory" | "alerts";
export type TemperatureStatus = "within" | "below" | "above";
export type TemperatureSource = "Simulated sensor" | "Manual reading";
export type StockStatus = "sufficient" | "low" | "out";
export type InventoryCategory = "Medicine" | "Vaccine" | "Medical Supply";
export type InventorySortBy = "name-asc" | "name-desc" | "qty-asc" | "qty-desc";
export type SimulationMode = "normal" | "high" | "low";
export type DateRangePreset = "today" | "24h" | "3d" | "7d" | "custom";
export type BadgeTone = "success" | "warning" | "critical" | "info" | "offline";
export type AlertFamily = "temperature" | "inventory" | "connectivity";

export type StockMovementReason =
  | "Restocked"
  | "Dispensed"
  | "Physical count adjustment"
  | "Initial record";

export type AlertType =
  | "temperature-high"
  | "temperature-low"
  | "stock-low"
  | "stock-out"
  | "reading-outdated";

export interface TemperatureRecord {
  id: string;
  timestamp: string; // ISO-8601 in Philippine Standard Time (+08:00)
  temperature: number;
  intervalSeconds?: number;
  status: TemperatureStatus;
  source: TemperatureSource;
  note?: string;
}

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  quantity: number;
  minimumStock: number;
  updatedAt: string;
}

export interface StockMovementRecord {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  previousQuantity: number;
  newQuantity: number;
  change: number;
  unit: string;
  reason: StockMovementReason;
  note?: string;
  recordedAt: string;
}

export interface AlertRecord {
  id: string;
  key: string;
  type: AlertType;
  title: string;
  message: string;
  related: string;
  relatedTarget: string;
  relatedItemId?: string;
  recordedValue: string;
  guidance: string;
  startedAt: string;
  resolvedAt: string | null;
  acknowledgedAt: string | null;
  reviewNote?: string;
}

export interface InventoryFilters {
  search: string;
  status: "all" | StockStatus;
  category: "all" | InventoryCategory;
  sortBy: InventorySortBy;
  recentSearches: string[];
}

export interface TemperatureFilters {
  preset: DateRangePreset;
  status: "all" | TemperatureStatus;
  startDate: string;
  endDate: string;
  sortOrder: "desc" | "asc";
}

export interface AlertFilters {
  search: string;
  status: "all" | "active" | "resolved";
  type: "all" | AlertFamily;
}

export interface UiPreferences {
  sidebarCollapsed: boolean;
}

export interface ReturnContext {
  fromPage: PageId;
  label: string;
}

export interface NavigationIntent {
  stockStatus?: "all" | StockStatus;
  inventorySearch?: string;
  inventoryCategory?: "all" | InventoryCategory;
  alertStatus?: "all" | "active" | "resolved";
  alertType?: "all" | AlertFamily;
  tempRange?: DateRangePreset;
  fromPage?: PageId;
  returnLabel?: string;
  nonce: number;
}

export interface SimulationSettings {
  running: boolean;
  mode: SimulationMode;
  intervalMs: number;
}

export interface MonitoringSettings {
  min: number;
  max: number;
  intervalSeconds: number;
}

export interface AppData {
  monitoring: MonitoringSettings;
  isAuthenticated: boolean;
  page: PageId;
  deviceOnline: boolean;
  currentDemoTime: string;
  disconnectedAt: string | null;
  simulation: SimulationSettings;
  temperatures: TemperatureRecord[];
  inventory: InventoryItem[];
  stockMovements: StockMovementRecord[];
  alerts: AlertRecord[];
  nextAlertSeq: number;
  filters: {
    inventory: InventoryFilters;
    temperature: TemperatureFilters;
    alerts: AlertFilters;
  };
  preferences: UiPreferences;
}

export interface UndoSnapshot {
  label: string;
  deviceOnline: boolean;
  currentDemoTime: string;
  disconnectedAt: string | null;
  temperatures: TemperatureRecord[];
  inventory: InventoryItem[];
  stockMovements: StockMovementRecord[];
  alerts: AlertRecord[];
  nextAlertSeq: number;
}

export interface Toast {
  id: number;
  message: string;
  tone: "success" | "info" | "error";
  canUndo?: boolean;
}

export type AppAction =
  | { type: "LOGIN" }
  | { type: "LOGOUT" }
  | { type: "NAVIGATE"; page: PageId }
  | { type: "SAVE_ITEM"; item: InventoryItem }
  | { type: "DELETE_ITEM"; id: string }
  | {
      type: "UPDATE_QUANTITY";
      id: string;
      quantity: number;
      reason: StockMovementReason;
      note?: string;
    }
  | { type: "APPLY_TEMPERATURE"; temperature: number; mode?: SimulationMode }
  | { type: "RECORD_MANUAL_TEMPERATURE"; temperature: number; note?: string }
  | { type: "SAVE_MONITORING"; settings: MonitoringSettings }
  | { type: "SIMULATION_TICK" }
  | { type: "SET_SIMULATION_RUNNING"; running: boolean }
  | { type: "SET_SIMULATION_SPEED"; intervalMs: number }
  | { type: "SET_CONNECTION"; online: boolean; jumpToOutdated?: boolean }
  | { type: "ADVANCE_TIME"; seconds: number }
  | { type: "ACKNOWLEDGE_ALERT"; id: string; note?: string }
  | { type: "INVENTORY_SCENARIO"; itemId: string; scenario: "low" | "out" | "replenish" }
  | { type: "UPDATE_INVENTORY_FILTERS"; patch: Partial<InventoryFilters> }
  | { type: "ADD_RECENT_SEARCH"; term: string }
  | { type: "CLEAR_RECENT_SEARCHES" }
  | { type: "UPDATE_TEMPERATURE_FILTERS"; patch: Partial<TemperatureFilters> }
  | { type: "UPDATE_ALERT_FILTERS"; patch: Partial<AlertFilters> }
  | { type: "TOGGLE_SIDEBAR" }
  | { type: "RESTORE_UNDO"; snapshot: UndoSnapshot }
  | { type: "RESET" };
