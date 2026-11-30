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
- **Shared Components**: `AppShell.tsx`, `BrandMark.tsx`, `ErrorBoundary.tsx`, `HelpTip.tsx`, `Modal.tsx`, `Pagination.tsx`, `StatusBadge.tsx`, `StorageMonitor.tsx`, `TemperatureChart.tsx`, `ToastRegion.tsx`, `DemoControls.tsx`
- **Inventory Modals**: `src/components/inventory/InventoryDetailModal.tsx`, `SupplyFormModal.tsx`, `StockQuantityModal.tsx`
- **Approved 5 Pages**: `LoginPage.tsx`, `DashboardPage.tsx`, `TemperatureHistoryPage.tsx`, `InventoryPage.tsx`, `AlertsPage.tsx`
