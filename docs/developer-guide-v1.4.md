# BantayLunas V1.4 — Developer Source Code Guide & Phase 11 Handoff

**System Title:** BantayLunas: An IoT-Enabled Medicine and Vaccine Storage Monitoring and Inventory Management System for Community Health Centers  
**Official Tagline:** Safeguarding Medicines, Protecting Communities.  
**Prototype Deliverable:** V1.4 — Responsive, Dynamic, and Usability-Optimized Interactive Prototype (Phase 11)  
**Target Production Stack:** 1× ESP32, 1× DS18B20 temperature sensor, 1 monitored storage unit (`Storage Unit 01`), Wi-Fi / mobile hotspot, Laravel, Tailwind CSS, MySQL, Arduino IDE, cloud hosting.

---

## 1. Phase 11 (V1.4) Enhancements Overview

Building on Phases 1–10 without adding out-of-scope modules, V1.4 elevates everyday usability, responsiveness, and interaction safety:

### Category A — Recommended for Production Laravel + Tailwind CSS Implementation

- **Collapsible Desktop Sidebar**: Expandable (`240px`) and collapsed icon-rail (`78px`) modes via `Alt+B` or the sidebar toggle button; adapts cleanly to tablet (`<= 860px` 2-column inventory cards) and mobile (`< 768px` bottom navigation + expandable mobile filter panel).
- **Adaptive Temperature Chart**: Uses `ResizeObserver` (`src/components/TemperatureChart.tsx`) to switch to compact viewBox geometry and reduced X-axis tick density on narrow viewports (`< 520px`) while detecting genuine connectivity gaps strictly from unfiltered chronological records (`src/logic/temperature.ts`).
- **Interconnected Navigation & Return Context**: Clicking Dashboard shortcuts or Alert inspection links applies matching destination filters and displays a lightweight `Back to ...` return bar (`AppShell.tsx`).
- **Persistent Page Filters & Recent Searches**: Retains Inventory, Temperature History, and Alert filter state across page switches; optionally remembers up to 4 recent inventory search terms.
- **Visual Stock-Level Indicator Bars**: Subtle horizontal fill bars (`getStockBarPercent`) on Inventory rows and mobile/tablet cards provide instant visual comparison against minimum stock levels alongside text badges.
- **Enhanced 3-Column Stock Preview**: `StockQuantityModal` displays **Current**, **Adjustment** (`+20`, `-10`, etc.), and **Resulting stock + status badge** before confirmation.
- **Unsaved Changes Protection**: `Modal.tsx` warns before discarding modified fields in `SupplyFormModal` and `StockQuantityModal`, while closing clean forms with zero friction.
- **Keyboard Shortcuts**: `/` focuses Inventory search; `Alt+1`–`Alt+4` switch pages; `Alt+B` toggles the sidebar (automatically ignored while typing in inputs or inside open dialogs).
- **Error Boundary Recovery**: `src/components/ErrorBoundary.tsx` catches unexpected runtime UI errors and offers clean reload/recovery actions.

### Category B — Prototype Demonstration Only (Exclude from Production)

- **Single-Step Toast Undo (`dispatchWithUndo`)**: Reverses recent demonstration changes (stock edits, supply creation, temperature/connectivity scenarios) directly from the notification toast; cleared on Reset/Logout.
- **Dynamic Presentation Controls (`DemoControls.tsx`, `Alt+P`)**: Live accelerated simulation, custom temperature input with preview, searchable medical supply selector for any item, inline custom stock adjustments, step-by-step disconnection timeout, quick supply form, and confirmed Reset Demo.
- **Debounced `localStorage` Persistence (`src/state/storage.ts`)**: Saves fictional state, filters, and sidebar preference locally with compact temperature tuples (`180ms` debounce).

---

## 2. Core Source Map

- **Constants & Types**: `src/constants/monitoring.ts`, `src/types/index.ts`
- **Production Business Logic (Category A)**: `src/logic/temperature.ts`, `src/logic/inventory.ts`, `src/logic/alerts.ts`
- **Demo Simulation & Seed Data (Category B)**: `src/logic/simulation.ts`, `src/data/inventorySeed.ts`, `src/data/temperatureSeed.ts`, `src/data/seedData.ts`, `src/state/storage.ts`
- **State & Hooks**: `src/state/AppState.tsx`, `src/hooks/useDialogFocusTrap.ts`
- **Utilities**: `src/utils/formatters.ts` (Asia/Manila formatting), `src/utils/export.ts` (CSV), `src/utils/pagination.ts`
- **Shared Components**: `AppShell.tsx`, `BrandMark.tsx`, `ErrorBoundary.tsx`, `HelpTip.tsx`, `ManualReadingModal.tsx`, `Modal.tsx`, `Pagination.tsx`, `StatusBadge.tsx`, `StorageMonitor.tsx`, `TemperatureChart.tsx`, `ToastRegion.tsx`, `DemoControls.tsx`, `alertIcon.ts`
- **Inventory Modals**: `src/components/inventory/InventoryDetailModal.tsx`, `SupplyFormModal.tsx`, `StockQuantityModal.tsx`, `DeleteSupplyModal.tsx`
- **Approved 5 Pages**: `LoginPage.tsx`, `DashboardPage.tsx`, `TemperatureHistoryPage.tsx`, `InventoryPage.tsx`, `AlertsPage.tsx`

---

## 3. Monitoring and Alert Rules

These rules live in `src/logic/` and are covered by unit tests. Port them as-is to the production backend.

### Temperature and connectivity (`src/logic/temperature.ts`)

- A reading is **within** range at `2°C–8°C` inclusive, otherwise **below** or **above**.
- The sensor reports every `60s`. A reading is **outdated** once it is `180s` old or more (`isReadingOutdated`). Only sensor readings count; a manual backup entry never makes an offline sensor look current (`getLatestSensorReading`).
- Two consecutive readings more than `180s` apart form a **missing-data period**. The chart never draws a line across it.
- An excursion seen again after a missing-data period counts as a **new out-of-range event**, because nothing is known about the storage condition while the sensor was silent.

### Alerts (`src/logic/alerts.ts`)

| Alert type                             | Raised when                                                       | Resolves when                                                               |
| -------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `temperature-high` / `temperature-low` | The latest reading (sensor or manual) is above / below the limits | A later reading is no longer above / below                                  |
| `reading-outdated`                     | The last sensor reading is `180s` old or more, or there is none   | A new sensor reading arrives                                                |
| `stock-low`                            | Quantity is above zero and at or below the minimum stock          | Quantity rises above the minimum, or drops to zero (`stock-out` takes over) |
| `stock-out`                            | Quantity is zero                                                  | Quantity rises above zero                                                   |

- Temperature alerts stay active while the sensor is offline: losing monitoring is not evidence that the temperature returned to normal.
- `reading-outdated` does not depend on the device's online flag. A device that is marked online but has stopped sending readings is still an outage.
- `syncAlerts` keeps at most one active alert per condition (by `key`). Ongoing alerts are updated in place; a condition that clears and comes back creates a new `ALT-###` record.
- Pages pick alert icons through `getAlertIcon` (`src/components/alertIcon.ts`): temperature → thermometer, inventory → crossed-out package, connectivity → Wi-Fi off.

### Temperature History summary

The summary cards (latest, lowest, highest, average, out-of-range events, missing-data periods) are computed from **every reading in the selected date range** (`filterReadingsByRange`, then `computeTemperatureStats`). The status filter only narrows the table and chart, so filtering to "Above limit" never changes what "Latest reading" or the event count means. The Dashboard uses the same two helpers for its period selector.

---

## 4. Saved Demo Data (`src/state/storage.ts`, Category B)

`loadPersistedDemoState` reads `localStorage["bantaylunas-demo-v5"]` (`DEMO_STORAGE_KEY`) and checks everything before using it:

- Missing, unreadable, or empty data → the seed dataset is loaded.
- A saved timeline more than 12 hours old → the seed dataset is loaded, keeping only the sign-in state, open page, and sidebar preference.
- Damaged temperature tuples or supply records are **dropped, not repaired**, with a console warning; a repaired value could become false data (for example, a missing temperature turning into a low-temperature alert). If no valid readings remain, the seed dataset is loaded.
- An unknown page falls back to the Dashboard. An unknown simulation mode or interval falls back to `normal` / `3000ms`, because an interval such as `0` would make the simulation tick nonstop.

The reducer applies the same guard: `SET_SIMULATION_SPEED` ignores any interval not in `SIMULATION_INTERVAL_OPTIONS_MS`.

---

## 5. Shared Helpers

Prefer these over writing the logic again in a page:

| Helper                                               | Purpose                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ |
| `paginate` (`utils/pagination.ts`)                   | Clamps the requested page and returns `{ page, totalPages, pageItems }`        |
| `filterReadingsByRange` (`logic/temperature.ts`)     | Applies the `today`, `24h`, `3d`, `7d`, or custom PHT date range               |
| `getTemperatureStatusTone` (`logic/temperature.ts`)  | Badge tone for a temperature status                                            |
| `isTemperatureInputInRange` (`logic/temperature.ts`) | Rejects typed temperatures outside `-10°C` to `40°C` as likely typing mistakes |
| `sortInventoryItems` (`logic/inventory.ts`)          | Name or quantity sort; equal quantities fall back to name order                |
| `matchesSupplySearch` (`logic/inventory.ts`)         | Case-insensitive match on supply name, code, or category                       |
| `getUnusedSupplyName` (`logic/inventory.ts`)         | Adds the next free number to a sample supply name so names never repeat        |
| `getAlertFamily` / `getAlertIcon`                    | Group alert types into temperature, inventory, and connectivity                |
