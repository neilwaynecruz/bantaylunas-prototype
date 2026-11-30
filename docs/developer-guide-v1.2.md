# BantayLunas V1.3 — Developer Source Code Guide & Refactored Handoff

**System Title:** BantayLunas: An IoT-Enabled Medicine and Vaccine Storage Monitoring and Inventory Management System for Community Health Centers  
**Official Tagline:** Safeguarding Medicines, Protecting Communities.  
**Prototype Deliverable:** V1.3 — Refined, Dynamic, and Presentation-Ready Interactive Prototype (Phase 10)  
**Target Production Stack:** 1× ESP32, 1× DS18B20 temperature sensor, 1 monitored storage unit (`Storage Unit 01`), Wi-Fi / mobile hotspot, Laravel, Tailwind CSS, MySQL, Arduino IDE, cloud hosting.

---

## 1. Project Overview

BantayLunas V1.2 is a frontend React + TypeScript + Tailwind CSS v4 interactive prototype built to demonstrate community health center storage-temperature monitoring, medical supply inventory management, and condition-based alerting across five approved pages:

1. **Login** (`src/pages/LoginPage.tsx`)
2. **Monitoring Dashboard** (`src/pages/DashboardPage.tsx`)
3. **Temperature History** (`src/pages/TemperatureHistoryPage.tsx`)
4. **Inventory Management** (`src/pages/InventoryPage.tsx`)
5. **Alerts** (`src/pages/AlertsPage.tsx`)

All data is fictional and client-side. No real IoT hardware, patient medical records, or production authentication services are connected.

---

## 2. Folder Structure

```text
src/
├── constants/
│   └── monitoring.ts              # Shared domain constants, illustrative limits, units, categories, demo account
├── types/
│   └── index.ts                   # Standardized TypeScript domain interfaces and union types
├── logic/
│   ├── temperature.ts             # [Category A] Temperature validation, status, outdated check, stats, chart series
│   ├── inventory.ts               # [Category A] Stock status, summary counts, validation, quantity math, item codes
│   ├── alerts.ts                  # [Category A] Condition evaluation, deduplication, resolution, priority helpers
│   └── simulation.ts              # [Category B] Prototype-only temperature drift & scenario helpers
├── data/
│   ├── inventorySeed.ts           # [Category B] 40 fictional Philippine community health supplies
│   ├── temperatureSeed.ts         # [Category B] 7-day 60-second simulated temperature readings + excursions & gaps
│   └── seedData.ts                # [Category B] Deterministic initial dataset builder (reuses logic/alerts.ts)
├── hooks/
│   └── useDialogFocusTrap.ts      # Shared keyboard focus-trap and Escape-key handler for modals and drawer
├── state/
│   ├── storage.ts                 # [Category B] Compact localStorage save/load with explicit error logging
│   └── AppState.tsx               # Shared React Context + Reducer connecting all 5 pages
├── utils/
│   └── formatters.ts              # Philippine Standard Time (Asia/Manila) date, time, and elapsed formatters
├── components/
│   ├── AppShell.tsx               # Authenticated sidebar, topbar, mobile navigation, safety footer
│   ├── BrandMark.tsx              # Official BantayLunas SVG logo wrapper (/public/brand/*.svg)
│   ├── DemoControls.tsx           # [Category B] Presentation-only live simulation & 12-scenario drawer
│   ├── HelpTip.tsx                # Accessible click/Escape contextual help disclosure
│   ├── Modal.tsx                  # Accessible dialog shell using useDialogFocusTrap
│   ├── Pagination.tsx             # Reusable pagination bar (Inventory, Temperature History, Alerts)
│   ├── StatusBadge.tsx            # Semantic icon + text + color status indicator
│   ├── StorageMonitor.tsx         # Storage Unit 01 live card, range indicator, outdated/manual backup state
│   ├── TemperatureChart.tsx       # Responsive SVG chart with tooltips and non-interpolated connectivity gaps
│   ├── ToastRegion.tsx            # aria-live feedback notifications (success, info, error)
│   └── inventory/
│       ├── InventoryDetailModal.tsx  # Supply detail inspection modal
│       ├── SupplyFormModal.tsx       # Add / Edit medical supply modal with validation
│       └── StockQuantityModal.tsx    # 3-mode Add / Reduce / Set stock update modal with live preview
├── pages/
│   ├── LoginPage.tsx
│   ├── DashboardPage.tsx
│   ├── TemperatureHistoryPage.tsx
│   ├── InventoryPage.tsx
│   └── AlertsPage.tsx
├── App.tsx
├── index.css                      # Care & Clarity design tokens, layout, components, responsive rules
└── main.tsx
```

---

## 3. Component Organization

- **Reusable UI components** (`src/components/`): `Modal`, `Pagination`, `StatusBadge`, `HelpTip`, `ToastRegion`, `BrandMark`, `StorageMonitor`, `TemperatureChart`, `AppShell`.
- **Inventory-specific dialog components** (`src/components/inventory/`): `InventoryDetailModal`, `SupplyFormModal`, `StockQuantityModal` — extracted from `InventoryPage.tsx` so each dialog has a single responsibility.
- **Presentation-only utility** (`src/components/DemoControls.tsx`): Kept separate from normal navigation and clearly labeled as excluded from production workflows.
- **Page components** (`src/pages/`): Coordinate layout, page-local filter/pagination UI state, and dispatch actions to `AppState`.

---

## 4. Data Flow

1. **Single Source of Truth**: `AppStateProvider` (`src/state/AppState.tsx`) holds `temperatures`, `inventory`, `alerts`, `deviceOnline`, `currentDemoTime`, and `simulation` settings.
2. **Derived Counts Only**: Dashboard cards, Inventory summary cards, Alert filter counts, and Topbar/Sidebar badges are computed directly from shared state via `getInventorySummary()`, `getActiveAlerts()`, `getResolvedAlerts()`, and `computeTemperatureStats()`. No duplicate counts are stored.
3. **Cross-Page Shortcuts**: `navigateTo(page, intent)` passes lightweight filter intents (e.g., opening Inventory filtered to `low` or `out`, or Alerts filtered to `active`) so every page stays synchronized.
4. **Persistence**: Changes save automatically to `localStorage` via `src/state/storage.ts` using compact temperature tuples (`[timestamp, temperature, sourceFlag]`). Corrupted or unavailable storage logs a warning and restores the clean seed dataset.

---

## 5. Business Logic Reference (Category A — Reusable in Laravel)

| Rule Area                  | File                       | Core Functions                                                                                                                             |
| -------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Temperature monitoring** | `src/logic/temperature.ts` | `isValidTemperature`, `getTemperatureStatus`, `getElapsedSeconds`, `isReadingOutdated`, `computeTemperatureStats`, `buildChartSeries`      |
| **Inventory management**   | `src/logic/inventory.ts`   | `getStockStatus`, `getStockStatusTone`, `getInventorySummary`, `calculateUpdatedQuantity`, `validateInventoryForm`, `generateNextItemCode` |
| **Alert lifecycle**        | `src/logic/alerts.ts`      | `buildStockAlertDescriptor`, `evaluateActiveAlerts`, `syncAlerts`, `getAlertFamily`, `getAlertSeverity`, `getAlertPriority`                |

### Key Domain Rules Preserved

- **Stock status**: `quantity === 0` → `out`; `quantity <= minimumStock` → `low`; otherwise `sufficient`. Out-of-stock always takes precedence over low-stock.
- **Temperature limits (illustrative)**: `< 2°C` → `below`; `> 8°C` → `above`; `2°C–8°C` inclusive → `within`.
- **Outdated reading (illustrative)**: If elapsed time since the latest successful reading reaches `180s` (3 minutes) or device connectivity is interrupted past threshold, current temperature is marked **unavailable** and the last recorded value is shown strictly as historical context.
- **Alert deduplication & non-dismissal**: `syncAlerts()` keeps at most one active alert per condition key, updates ongoing alerts in place, and resolves alerts only when the underlying condition returns to normal. `ACKNOWLEDGE_ALERT` marks staff review (`acknowledgedAt`) without resolving or hiding the alert.

---

## 6. Simulation Guide (Category B — Prototype Only)

- **Seed Data** (`src/data/`): Deterministic 40 supplies (`29` sufficient, `8` low, `3` out), 7-day 60-second temperature history (`9,974` readings with 7 excursions and 4 missing-data connectivity gaps), and 28 coherent alerts (`11` active, `17` resolved).
- **Live Simulation Timer** (`src/state/AppState.tsx` + `src/logic/simulation.ts`): One single `window.setInterval` runs only when `isAuthenticated && simulation.running` and is cleaned up automatically on pause, speed change, logout, or unmount.
- **Reset**: `dispatch({ type: "RESET" })` restores `createSeedData()` consistently across all pages after user confirmation.

---

## 7. Transition to Actual Laravel, MySQL & ESP32 Development

### Use as Direct Reference (Category A)

- Validation rules in `src/logic/inventory.ts` → translate into Laravel `FormRequest` validation and MySQL constraints (`quantity >= 0`, unique supply names).
- Condition-based alert reconciliation in `src/logic/alerts.ts` → translate into a Laravel `AlertService` triggered whenever a new ESP32 reading arrives or an inventory quantity changes.
- Temperature threshold & outdated-reading rules in `src/logic/temperature.ts` → evaluate in Laravel against `temperature_readings.recorded_at` and a scheduled connectivity check.
- UI layout, Tailwind CSS tokens, and Care & Clarity components → adapt directly into Blade/Tailwind or Inertia views.

### Replace Completely (Category B — Do Not Recreate in Production)

- `src/logic/simulation.ts` → replace with real HTTP POST ingestion from ESP32 + DS18B20.
- `src/data/*` → replace with MySQL tables (`inventory_items`, `temperature_readings`, `alerts`, `users`).
- `src/state/storage.ts` → replace with Laravel sessions & MySQL persistence.
- `src/components/DemoControls.tsx` → omit from production builds.
- `DEMO_ACCOUNT` in `src/constants/monitoring.ts` → replace with real Laravel authentication (`bcrypt`/hashed passwords, CSRF protection, session auth).

---

## 8. Development Conventions

- **Naming**: `camelCase` for variables/functions, `PascalCase` for React components/interfaces/types, `UPPER_SNAKE_CASE` for shared constants, `is`/`has` prefixes for booleans.
- **Readability**: Prefer explicit `if` statements and early returns over nested ternaries.
- **Comments**: Explain _why_ a rule or safeguard exists; omit comments that merely restate obvious syntax.
- **Formatting & Checks**: Run `npx tsc --noEmit`, `npm run format` (`oxfmt`), and `npm run build` (`vite build`) before every milestone or commit.
