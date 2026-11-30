# BantayLunas V1.1 — Phase 8 Developer Handoff Documentation

**System Title:** BantayLunas: An IoT-Enabled Medicine and Vaccine Storage Monitoring and Inventory Management System for Community Health Centers  
**Official Tagline:** Safeguarding Medicines, Protecting Communities.  
**Prototype Version:** V1.1 — Enhanced Interactive and Data-Rich Prototype (Phase 8)  
**Target Production Stack (Unchanged):** 1× ESP32, 1× DS18B20 temperature sensor, 1 monitored storage unit (`Storage Unit 01`), Wi-Fi / mobile hotspot, Laravel, Tailwind CSS, MySQL, Arduino IDE, cloud hosting.

---

## 1. Purpose of This Update

This document updates the Phase 7 technical handoff to reflect the verified Phase 8 (V1.1) interactive enhancements. All five approved pages (**Login**, **Monitoring Dashboard**, **Temperature History**, **Inventory Management**, **Alerts**), the **Care & Clarity** design system, official BantayLunas branding, and simplified academic architecture remain intact.

Every Phase 8 capability is explicitly separated into:

- **Category A — Proposed Production System Features** (feasible for Laravel + MySQL + Tailwind CSS implementation)
- **Category B — Prototype Demonstration Features Only** (exclusively for interactive Figma Make / academic demonstrations; **must not** be built into production)

---

## 2. Feature Classification (Category A vs. Category B)

### Category A — Proposed Production System Features

| Area                    | Feature                                                                                        | Notes for Laravel / MySQL Implementation                                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**           | Interactive Center Status summary shortcuts                                                    | Navigate to Inventory (`low`, `out`, `all`), Alerts (`active`), and Temperature History using query parameters (`?status=low`, etc.).    |
| **Dashboard**           | Period Temperature Overview (`24h`, `3d`, `7d`)                                                | Compute Latest, Min, Max, Average, and out-of-range events via SQL aggregates over valid readings only (exclude gaps).                   |
| **Dashboard**           | Prioritized Attention Required feed                                                            | Order active alerts: `reading-outdated` → `temperature-high`/`low` → `stock-out` → `stock-low`, with links to affected records.          |
| **Storage Monitor**     | Elapsed time & outdated-reading status                                                         | Compare server `NOW()` against latest `temperature_readings.recorded_at`; flag outdated after configured threshold (illustrative: 180s). |
| **Temperature History** | Presets (`Today`, `24h`, `3d`, `7d`, `Custom`), status filter, asc/desc sort, pagination       | Query `temperature_readings` with indexed `recorded_at` and `status`; paginate 15–20 rows/page.                                          |
| **Temperature History** | Excursion-preserving chart & connectivity gap bands                                            | Break plotted line segments whenever consecutive timestamps exceed the outdated threshold; never interpolate missing data or plot `0°C`. |
| **Temperature History** | Reading detail modal                                                                           | Lightweight view showing timestamp (PHT), value, status, range comparison, unit, and sensor source.                                      |
| **Inventory**           | Search (name/ID), category & status filters, sorting, pagination                               | Paginate 10 rows/page; calculate stock status strictly from `quantity` and `minimum_stock`.                                              |
| **Inventory**           | Add & Edit supply validation                                                                   | Require trimmed, case-insensitive unique name and non-negative integer `quantity` and `minimum_stock`.                                   |
| **Inventory**           | 3-mode Stock Quantity Update (`Add`, `Reduce`, `Set`)                                          | Preview resulting quantity and stock status client-side; enforce `quantity >= 0` in Laravel FormRequest & DB unsigned integer.           |
| **Inventory**           | Compact Record Details dialog                                                                  | Show current item fields, stock condition, last updated time, and linked active warning (if any).                                        |
| **Alerts**              | Condition-based deduplicated alert lifecycle                                                   | Enforce at most one active (`resolved_at IS NULL`) alert per condition key; out-of-stock replaces low-stock for the same item.           |
| **Alerts**              | Reviewed (`acknowledged_at`) vs. Resolved (`resolved_at`)                                      | Allow staff to mark an active alert as reviewed without hiding or dismissing the ongoing condition.                                      |
| **Accessibility & UX**  | Contextual help popovers (`HelpTip`), toast notifications, responsive views (`1440px`–`320px`) | Keep semantic icon + text + color badges and 44px touch targets on mobile.                                                               |

### Category B — Prototype Demonstration Features Only (Exclude from Production)

- Automatic frontend generation of fictional sensor readings (`SIMULATION_TICK`).
- Accelerated demonstration clock (`1 simulated min / 1.5s–5s` vs. 60s ESP32 interval).
- Manual temperature scenario injection (`9.2°C`, `1.4°C`, `5.1°C`).
- Manual simulated device disconnection and reconnection toggles.
- Predefined 12-scenario Presentation Controls drawer (`src/components/DemoControls.tsx`).
- Browser `localStorage` persistence (`bantaylunas-demo-v3`) and **Reset Demonstration Data** action.
- Pre-seeded 40-item fictional Philippine community health dataset, 7-day synthetic curve, and 28 seed alerts.

---

## 3. Shared Demonstration Dataset (`src/state/seedData.ts`)

All pages read from one unified React Context/Reducer state (`src/state/AppState.tsx`) seeded deterministically:

- **Medical Inventory (40 fictional items):**
  - 20 Medicines (`MED-001`–`MED-020`): 14 sufficient, 4 low, 2 out
  - 10 Vaccines (`VAC-001`–`VAC-010`): 7 sufficient, 2 low, 1 out
  - 10 General Medical Supplies (`SUP-001`–`SUP-010`): 8 sufficient, 2 low, 0 out
  - **Derived totals:** 29 Sufficient, 8 Low Stock, 3 Out of Stock (zero hardcoded summary counts).
- **Temperature History (7 days, 60-second interval):**
  - Window: `Jan 8, 2025 10:00 AM` to `Jan 15, 2025 10:00 AM` (Philippine Standard Time, `+08:00`).
  - **9,974 valid readings** across `Storage Unit 01` with realistic compressor oscillations (`~4.1°C–5.8°C`), **7 thermal excursions** (4 high up to `9.6°C`, 3 low down to `1.3°C`), and **4 connectivity interruption gaps** (18–35 minutes each where readings are genuinely absent).
- **Historical & Active Alerts (28 coherent records, `ALT-001`–`ALT-028`):**
  - 7 resolved temperature alerts derived directly from the 7 excursions in the temperature dataset.
  - 4 resolved connectivity alerts derived directly from the 4 gaps in the temperature dataset.
  - 6 resolved historical stock replenishment alerts from Days 1–6.
  - 11 active inventory alerts derived directly from the 8 low-stock and 3 out-of-stock seed items.

---

## 4. Proposed Database & Backend Impact (Pending Researcher Confirmation)

### Core Approved Inventory Columns (Phase 1–7 Baseline)

- `id`, `name` (unique), `quantity` (unsigned integer), `minimum_stock` (unsigned integer), `created_at`, `updated_at`.

### Proposed Lightweight Usability Columns (Introduced in V1.1 — Confirm Before Migration)

- `code` (`VARCHAR(20) UNIQUE`, e.g., `MED-001`, `VAC-001`, `SUP-001`) — supports quick item-ID lookup.
- `category` (`ENUM('Medicine', 'Vaccine', 'Medical Supply')`) — enables category filtering.
- `unit` (`VARCHAR(30)`, e.g., `Tablet`, `Vial`, `Sachet`, `Box`) — clarifies quantities in UI and alerts.

> **Scope Guardrail:** Do **not** add supplier tables, procurement orders, batch/expiry tracking, patient records, dispensing logs, or financial tables.

### Alerts Table Recommendations (`alerts`)

- Add `alert_code` (`ALT-001`), `condition_key` (for active deduplication), `related_item_id` (nullable FK to `inventory_items`), `recorded_value` (string summary), `started_at`, `acknowledged_at` (nullable — staff review timestamp, distinct from resolution), and `resolved_at` (nullable).
- Enforce deduplication in the Laravel service layer: when evaluating a condition, update an existing row where `condition_key = ? AND resolved_at IS NULL` instead of inserting duplicates.
- Stock transition rule: when `quantity === 0`, resolve any active `stock-low:{item_id}` alert and open/update `stock-out:{item_id}` so a single supply never produces two simultaneous active warnings.

### Connectivity & Outdated-Reading Logic (Laravel + ESP32)

- Production ESP32 posts temperature readings to a Laravel API endpoint every **60 seconds** (illustrative setting).
- A scheduled Laravel check (or dashboard query evaluation) compares `NOW()` to the latest `temperature_readings.recorded_at`.
- If elapsed time `>= 180 seconds` (illustrative outdated threshold):
  - Dashboard marks current temperature as **Unavailable / Outdated** and displays historical last reading separately with temporary manual backup recording guidance.
  - System opens one deduplicated `reading-outdated:storage` alert.
- Upon receipt of a new valid ESP32 reading:
  - System resolves the active `reading-outdated:storage` alert and re-evaluates temperature status (`< 2°C`, `2–8°C`, `> 8°C`).
  - Missing intervals remain empty in `temperature_readings` (never backfilled with `0°C` or synthetic readings).
- Web dashboard remains accessible even when the ESP32 device is disconnected.

---

## 5. Updated Verification Test Cases (Phase 8)

| ID    | Test Area                                   | Expected Result                                                                                                                 | Verified in V1.1 |
| ----- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| TC-01 | Login validation & demo fill                | Rejects empty/wrong input; demo credentials open Monitoring Dashboard                                                           | Pass             |
| TC-02 | Shared baseline counts                      | 40 supplies (29 sufficient, 8 low, 3 out), 11 active / 17 resolved (28 total) alerts, 5.2°C online                              | Pass             |
| TC-03 | Interactive Dashboard cards                 | Clicking Low/Out/Active cards opens destination page with filter pre-applied                                                    | Pass             |
| TC-04 | Dashboard Temperature Overview              | `24h` / `3d` / `7d` dynamically recalculate latest, min, max, avg, OOR events excluding gaps                                    | Pass             |
| TC-05 | 7-Day Temperature History & Gaps            | Displays 9,974 readings, 7 OOR events, 4 non-interpolated connectivity gap bands, reading modal, sort, pagination               | Pass             |
| TC-06 | Inventory Search, Filter, Sort, Pagination  | Search by name/ID (`MED-006`), category (`Vaccine` = 10), status, sort, and 10/page pagination work consistently                | Pass             |
| TC-07 | 3-Mode Stock Update & Validation            | Blocks negative stock; preview updates live; adding stock above min immediately resolves alert and updates Dashboard            | Pass             |
| TC-08 | Add/Edit Supply & Duplicate Check           | Rejects duplicate name; valid creation increments total across Inventory and Dashboard                                          | Pass             |
| TC-09 | Alert Lifecycle & Review vs. Resolve        | Marking active alert reviewed adds `Reviewed` badge without resolving/dismissing; fixing condition resolves alert               | Pass             |
| TC-10 | Live Simulation Engine                      | Start/Pause advances simulated clock (+60s per tick), appends readings, updates UI without real hardware claims                 | Pass             |
| TC-11 | Scenarios 1–12                              | All 12 scenarios mutate shared state coherently; Scenario 8 disables temp triggers & marks outdated; Scenario 12 resets cleanly | Pass             |
| TC-12 | Persistence & Responsive (`1440px`–`320px`) | `localStorage` preserves edits across reload; zero horizontal page overflow across 1440, 1280, 768, 390, and 320px              | Pass             |

---

## 6. Ethical, Privacy, and Clinical Safety Guardrails

- All names, stock counts, timestamps, and sensor readings in V1.1 are clearly identified as **fictional demonstration data**.
- **Zero patient information** is collected or stored anywhere in the UI or browser storage.
- The `2°C–8°C` temperature range and `180s` outdated threshold are explicitly labeled as **illustrative prototype settings**, not universal clinical storage guidelines.
- Alerts support human oversight only and never instruct staff to discard, approve, or administer any medicine or vaccine.
