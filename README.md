<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/04-reversed.svg" />
  <source media="(prefers-color-scheme: light)" srcset="public/brand/01-primary.svg" />
  <img src="public/brand/01-primary.svg" alt="BantayLunas — Safeguarding Medicines, Protecting Communities." width="340" />
</picture>

<br />
<br />

**An IoT-Enabled Medicine and Vaccine Storage Monitoring and Inventory Management System for Community Health Centers**

_Interactive Frontend Prototype — Version 1.5_

<p>
  <a href="https://bantaylunas.vercel.app/" target="_blank" rel="noopener noreferrer">
    <img src="https://img.shields.io/badge/Live_Demo-bantaylunas.vercel.app-153E39?style=for-the-badge&logo=vercel&logoColor=D6EDC8" alt="Live Demo on Vercel" />
  </a>
  <img src="https://img.shields.io/badge/React-19-153E39?style=for-the-badge&logo=react&logoColor=D6EDC8" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-347C70?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Vite-8-153E39?style=for-the-badge&logo=vite&logoColor=D6EDC8" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-347C70?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Vitest-Tested-216344?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest Tested" />
  <img src="https://img.shields.io/badge/Version-V1.5-216344?style=for-the-badge" alt="Version V1.5" />
</p>

**[Launch Live Interactive Prototype → https://bantaylunas.vercel.app/](https://bantaylunas.vercel.app/)**

</div>

---

## Overview

**BantayLunas** (_"Safeguarding Medicines, Protecting Communities."_) is a community health center monitoring prototype designed to help barangay and rural health workers track **refrigerated storage temperature** (`Storage Unit 01`), maintain **medical supply stock levels**, and respond to **condition-based alerts** from a single, calm, easy-to-read workspace.

Built around the **Care & Clarity** design system, this repository contains the high-fidelity interactive prototype (**V1.5**) created to demonstrate system workflows, data visualization, manual offline fallback logging, cold-chain exports, stock movement audit logs, responsiveness, and usability prior to full production integration with **ESP32 + DS18B20**, **Laravel**, **MySQL**, and **Tailwind CSS**.

> [!IMPORTANT]
> **Academic Prototype & Safety Notice**
> All temperature readings, medical supply quantities, timestamps, alerts, and login credentials in this repository are **fictional demonstration data**. This prototype is not connected to real sensor hardware, collects **no patient medical records**, and **does not determine whether any medicine or vaccine is safe for clinical use**. The `2°C–8°C` range and `3-minute` outdated threshold are illustrative prototype settings only.

---

## Quick Start

### Prerequisites

- **Node.js** 20+ and **npm** (or **pnpm**)

### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/neilwaynecruz/bantaylunas-prototype.git
cd bantaylunas-prototype

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open the local URL shown in your terminal (for example, `http://localhost:5173` or `http://localhost:8443`).

### Demo Sign-In Credentials

Open [https://bantaylunas.vercel.app/](https://bantaylunas.vercel.app/) or your local dev URL, click **Auto-fill** on the Login page, or enter:

| Field        | Value                    |
| ------------ | ------------------------ |
| **Email**    | `staff@bantaylunas.demo` |
| **Password** | `bantay123`              |

---

## The Five System Pages

BantayLunas intentionally preserves a focused, five-page structure tailored for community health center workflows:

| Page                        | Purpose                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Login**                | Minimalist split-canvas sign-in screen with a live cold-chain preview strip, icon-anchored inputs, show/hide password toggle, one-click **Auto-fill**, and safety disclaimer.                                                                                                                                                                                             |
| **2. Monitoring Dashboard** | At-a-glance status of `Storage Unit 01`, latest reading, set limit indicator (`2°C–8°C`), device connection state with inline **Log manual reading** fallback when offline, interactive summary shortcuts, recent temperature chart (`Last 24 hours` / `3 days` / `7 days`), supply overview, and active warnings.                                                        |
| **3. Temperature History**  | 7-day temperature exploration anchored dynamically to current Philippine Standard Time with date presets (`Today`, `Last 24 hours`, `Last 3 days`, `Last 7 days`, `Custom`), status filtering, **Log manual reading**, **Export CSV**, **Print log**, interactive SVG chart with honest missing-data gaps, reading detail modal, sorting, and pagination.                 |
| **4. Inventory Management** | Searchable, filterable, sortable, and paginated directory of 40 supplies with visual stock-level bars, **Export CSV**, **Print**, recent search chips, detail view with **Recent stock movements** audit trail, Add/Edit forms, **Delete supply** with confirmation & Undo, and a 3-mode stock adjustment modal (`Add`, `Reduce`, `Set`) with movement reasons and notes. |
| **5. Alerts**               | Condition-based log of active and past resolved warnings across temperature, inventory, and device connection events—with keyword search, deduplication, staff review (`Mark as reviewed`) with optional **staff review notes**, and direct jump links to affected records.                                                                                               |

---

## Key Features

### Temperature Monitoring & Data Visualization

- **Clean Time-Series Chart**: Shared responsive SVG chart displaying a soft green `2°C–8°C` illustrative band, crisp teal temperature curve, restrained red out-of-range peak markers, subtle gray shading **only** for genuine missing-data periods, and a clear latest-reading callout.
- **Honest Connectivity Handling**: When the last sensor reading is 3 minutes (`180s`) old or more, the current temperature is marked **Unavailable / Outdated**, the last reading is shown strictly as historical context, manual backup logging guidance appears, and missing readings are **never** fabricated or replaced with `0°C`. During the first 3 minutes after a disconnect, the sidebar shows **Simulated sensor offline** with the time since the last reading, not yet "Reading outdated".
- **Period Summaries**: The Temperature History summary cards (latest, lowest, highest, average, out-of-range events, missing-data periods) always describe the whole selected date range; the status filter only narrows the table and chart.
- **Adaptive Mobile Sizing**: Automatically adapts chart dimensions and X-axis tick density on narrow viewports (`320px–520px`) via `ResizeObserver` without forced horizontal scrolling.

### Medical Inventory Management

- **Realistic Fictional Dataset**: 40 Philippine community health center items (**20 medicines**, **10 vaccines**, **10 general medical supplies**) starting at **29 sufficient**, **8 low stock**, and **3 out of stock**—all summary counts calculated dynamically from shared state.
- **Visual Stock Bars & Fast Filtering**: Color-and-text stock bars on desktop rows and mobile/tablet cards, search by name or item ID (`MED-006`, `VAC-003`), category/status filters, sorting, recent search chips, and persistent filter state across page changes.
- **Safe Editing Workflows**: Prevents duplicate names and negative stock; displays **Current → Adjustment → Resulting stock + status** before saving; protects against accidentally discarding unsaved edits; supports one-click **Undo** in toast notifications for reversible edits.

### Alert Rules

- **Temperature warnings** come from the latest reading, sensor or manual. They stay active while the sensor is offline, because losing monitoring is not evidence that the temperature returned to normal.
- **Reading outdated** is raised whenever the last _sensor_ reading is 3 minutes old or more, even if the device is still marked online. A manual backup reading never clears it.
- **Stock warnings**: `Low stock` at or below the minimum level, `Out of stock` at zero.
- Each condition has at most one active alert. It resolves (and moves to history) when the condition clears, and a new alert is created if it returns.

### Dynamic Presentation Controls _(Prototype Demonstration Only)_

Accessible from the discreet **Presentation controls** button in the sidebar (or `Alt+P`):

- **Live Simulation Engine**: Start, pause, resume, step `+1 min`, and adjust accelerated demo speed (`1.5s`, `3.0s`, or `5.0s` per simulated minute).
- **Temperature Scenarios**: Quick presets (`Normal 5.2°C`, `High 9.2°C`, `Low 1.4°C`, `Recovery 5.1°C`) plus **custom temperature entry** (`-10°C` to `40°C`) with live status preview.
- **Dynamic Supply Scenarios**: **Searchable supply selector** for _any_ item in inventory, live item card, dynamic `Set low stock` / `Set out of stock` / `Replenish stock`, and inline custom stock adjustments.
- **Connection & Workflow Tools**: Step-by-step disconnection (`Disconnect (start timer)` + `Advance +3 min 30s`), instant outdated disconnection, `Reconnect device`, inline **Add medical supply** form, history range launcher, and confirmed **Reset demo data**.

### Responsive Layout & Keyboard Shortcuts

- **Desktop (`1024px–1920px+`)**: Collapsible sidebar (`240px` expanded / `78px` compact icon rail) with persisted preference.
- **Tablet (`768px–860px`)**: Clean 2-column inventory cards and adaptive grids with zero horizontal page overflow.
- **Mobile (`320px–767px`)**: Touch-friendly bottom navigation, stacked record cards, expandable mobile filters, and bottom-sheet modals.
- **Keyboard Shortcuts** _(inactive while typing in inputs or inside open dialogs)_:
  - `Alt + 1` – `Alt + 4` — Switch between Dashboard, Temperature History, Inventory, and Alerts
  - `Alt + B` — Collapse or expand the desktop sidebar
  - `Alt + P` — Toggle Presentation Controls
  - `/` — Focus the Inventory search input

---

## Simulated Demonstration Dataset

| Dataset                  |       Initial Seed | Details                                                                                                                                                     |
| ------------------------ | -----------------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Medical Supplies**     |       **40 items** | 20 Medicines (`MED-001`–`MED-020`), 10 Vaccines (`VAC-001`–`VAC-010`), 10 Supplies (`SUP-001`–`SUP-010`) · 29 Sufficient, 8 Low, 3 Out                      |
| **Temperature Readings** | **9,974 readings** | Rolling 7-day window anchored dynamically to current Philippine Standard Time (60-second intervals) · 7 thermal excursions · 4 genuine missing-data periods |
| **Alerts**               |     **28 records** | `ALT-001`–`ALT-028` · 11 active stock warnings + 17 resolved past alerts (7 temperature, 4 connection, 6 stock replenishments)                              |
| **Monitored Units**      |         **1 unit** | `Storage Unit 01` · 1 simulated ESP32 + DS18B20 sensor · 1 demo account                                                                                     |

---

## Project Structure

```text
bantaylunas-prototype/
├── BantayLunas-logo-package/   # Official vector & PNG brand assets + usage guide
├── docs/                       # Developer handoff & V1.4 source code guide
├── public/brand/               # Served SVG logos, compact reversed mark, favicons
├── src/
│   ├── constants/
│   │   └── monitoring.ts       # Shared limits, intervals, page sizes, demo account
│   ├── types/
│   │   └── index.ts            # Domain TypeScript interfaces and reducer actions
│   ├── logic/
│   │   ├── temperature.ts      # [Production ref] Validation, gap detection, stats, downsampling
│   │   ├── inventory.ts        # [Production ref] Stock rules, summary counts, validation, stock bars
│   │   ├── alerts.ts           # [Production ref] Condition evaluation, deduplication, resolution
│   │   └── simulation.ts       # [Demo only] Simulated thermal drift & stock scenario math
│   ├── data/
│   │   ├── inventorySeed.ts    # [Demo only] 40 fictional community health supplies
│   │   ├── temperatureSeed.ts  # [Demo only] Deterministic 7-day 60s temperature dataset
│   │   └── seedData.ts         # [Demo only] Builds canonical starting AppData
│   ├── state/
│   │   ├── AppState.tsx        # Single source of truth (Context + Reducer + Undo + Timers)
│   │   └── storage.ts          # [Demo only] Validated, compact localStorage persistence
│   ├── hooks/
│   │   └── useDialogFocusTrap.ts # Shared Escape-key and keyboard focus-trap hook
│   ├── utils/
│   │   ├── formatters.ts       # Philippine Standard Time (Asia/Manila) formatting helpers
│   │   ├── export.ts           # CSV building and download
│   │   └── pagination.ts       # Shared page clamping and slicing for all paginated lists
│   ├── components/
│   │   ├── inventory/          # InventoryDetailModal, SupplyFormModal, StockQuantityModal
│   │   ├── alertIcon.ts        # One icon per alert family, shared by Dashboard and Alerts
│   │   ├── AppShell.tsx        # Collapsible sidebar, topbar, return bar, mobile navigation
│   │   ├── BrandMark.tsx       # Cohesive official logo + aligned tagline variants
│   │   ├── DemoControls.tsx    # [Demo only] Dynamic presentation controls drawer
│   │   ├── ErrorBoundary.tsx   # Unexpected runtime error recovery view
│   │   ├── StorageMonitor.tsx  # Storage Unit 01 live card & outdated-reading notice
│   │   ├── TemperatureChart.tsx# Adaptive interactive SVG time-series chart
│   │   ├── ManualReadingModal.tsx # Manual backup temperature entry
│   │   └── ...                 # Modal, Pagination, StatusBadge, HelpTip, ToastRegion
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── TemperatureHistoryPage.tsx
│   │   ├── InventoryPage.tsx
│   │   └── AlertsPage.tsx
│   ├── App.tsx
│   ├── index.css               # Care & Clarity design tokens & responsive styles
│   └── main.tsx
├── index.html
├── package.json
└── vite.config.ts
```

---

## Transitioning to Production (ESP32 + Laravel + MySQL)

This codebase cleanly separates **Category A** logic (reusable rules for production) from **Category B** prototype utilities (for demonstration only):

| Category                          | Modules in This Repo                                                                                                 | Production Implementation Path                                                                                                                                                       |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Category A — Keep / Translate** | `src/logic/temperature.ts`, `src/logic/inventory.ts`, `src/logic/alerts.ts`, Care & Clarity UI & responsive patterns | Port validation to Laravel `FormRequest`, alert sync to a Laravel `AlertService`, and storage queries to indexed MySQL tables (`temperature_readings`, `inventory_items`, `alerts`). |
| **Category B — Replace / Omit**   | `src/logic/simulation.ts`, `src/data/*`, `src/state/storage.ts`, `src/components/DemoControls.tsx`, `DEMO_ACCOUNT`   | Replace with real HTTP telemetry from **1× ESP32 + 1× DS18B20**, MySQL persistence, and standard Laravel session authentication. Omit presentation controls from production builds.  |

For complete technical details, see [docs/developer-guide-v1.4.md](docs/developer-guide-v1.4.md) and [docs/developer-handoff-v1.1.md](docs/developer-handoff-v1.1.md).

---

## Available Scripts

| Command            | Description                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`      | Start the Vite development server with hot module reload                                                                  |
| `npm run build`    | Build the optimized production bundle into `dist/`                                                                        |
| `npm run preview`  | Preview the built production bundle locally                                                                               |
| `npm test`         | Run Vitest unit tests for temperature, inventory, alert, simulation, saved-data loading, pagination, and CSV export logic |
| `npm run format`   | Format source files using `oxfmt`                                                                                         |
| `npx tsc --noEmit` | Run strict TypeScript type-checking                                                                                       |

---

<div align="center">
  <sub><strong>BantayLunas</strong> · Safeguarding Medicines, Protecting Communities.</sub>
</div>
