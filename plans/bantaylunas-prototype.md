# BantayLunas High-Fidelity Interactive Prototype — Implementation Plan

## 1. Goal and Scope

Build a complete React + Vite + Tailwind CSS v4 frontend prototype for **BantayLunas: An IoT-Enabled Medicine and Vaccine Storage Monitoring and Inventory Management System for Community Health Centers**.

The finished prototype will:

- Contain exactly five user-facing pages: Login, Monitoring Dashboard, Temperature History, Inventory Management, and Alerts.
- Use one shared client-side data model so temperatures, stock statuses, summary counts, and alerts remain consistent.
- Support demonstration login/logout, navigation, filtering, inventory CRUD-like actions, scenario simulation, alert generation/resolution, connectivity interruption/restoration, and local persistence.
- Be responsive at desktop, laptop, tablet, and mobile widths.
- Be explicit that all information is simulated and that the prototype supports—not replaces—professional judgment and established healthcare procedures.
- Stay feasible to reproduce later with Laravel, MySQL, Tailwind CSS, and a lightweight chart library.

Out of scope: backend services, real authentication, external APIs, live IoT hardware, patient records, procurement, suppliers, expiration tracking, dispensing, financial records, predictive analytics, reporting/export, humidity, multiple storage units, automatic control, SMS, complex roles, or any page/module beyond the five approved pages.

## 2. Repository Baseline and Technical Decisions

Current repository facts:

- React 19 + Vite 8 + TypeScript 5.7.
- Tailwind CSS v4 is available through `@tailwindcss/vite`.
- `src/App.tsx` is an empty application shell.
- `src/index.css` only imports Tailwind.
- No router, chart, state-management, icon, or component libraries are installed.

Implementation decisions:

- Keep the app as a small single-page React application.
- Use an internal `PageId` state for the four authenticated destinations and authentication state for Login; do not add a routing dependency for this five-page prototype.
- Add `lucide-react` as the only runtime dependency for consistent outline icons.
- Build charts as accessible, responsive SVG components rather than adding a charting package. This keeps the prototype lightweight and the later Laravel implementation straightforward.
- Use React context + reducer as the single source of truth for temperatures, inventory, alerts, connectivity, authentication, filters, dialogs, and feedback.
- Persist mutable prototype data and authentication state to a versioned localStorage key. Include “Reset demo data” in presentation controls to restore the canonical seed dataset.
- Use semantic HTML, native form controls, dialogs implemented with accessible modal semantics, visible focus states, and `aria-live` feedback.
- Use Google Fonts CSS imports for Manrope and Inter in `src/index.css`, with robust local/system fallbacks.

## 3. Proposed File Structure

Create a small, explicit component architecture:

```text
src/
  App.tsx
  index.css
  components/
    AppShell.tsx
    BrandMark.tsx
    Header.tsx
    Sidebar.tsx
    MobileNavigation.tsx
    StatusBadge.tsx
    TemperatureChart.tsx
    StorageMonitor.tsx
    DemoControls.tsx
    Modal.tsx
    ToastRegion.tsx
    EmptyState.tsx
  pages/
    LoginPage.tsx
    DashboardPage.tsx
    TemperatureHistoryPage.tsx
    InventoryPage.tsx
    AlertsPage.tsx
  state/
    AppState.tsx
    seedData.ts
    selectors.ts
    types.ts
  utils/
    formatters.ts
    inventory.ts
    alerts.ts
```

Keep components page-specific when they are not reused; extract only recurring or behavior-heavy elements.

## 4. Design Foundation

### 4.1 Tokens

Define CSS custom properties in `src/index.css` and map them to purposeful utility classes where helpful:

- Brand: Forest Teal `#153E39`, Eucalyptus `#347C70`, Citron Mist `#D6EDC8`, Carbon Green `#202F2C`.
- Surfaces: Warm Ivory `#F7F6F0`, Pure White `#FFFFFF`, Mineral Sage `#E7EEE8`, Soft Border `#D8E2DB`, Muted Green Gray `#596B65`.
- Semantic pairs:
  - Success: `#216344` on `#E5F3E8`.
  - Warning: `#946000` on `#FFF1D5`.
  - Critical: `#AC3D38` on `#FCE8E5`.
  - Information: `#315B87` on `#E8F0F8`.
  - Offline: `#59636C` on `#EDF0F2`.
- Typography: Manrope for brand/headings; Inter for body/UI. Enable tabular numerals for readings, timestamps, and quantities.
- Radius: 8–10px controls, 12–16px cards/modals.
- Spacing: 8-point rhythm, with compact 4px adjustments only for icon/text alignment.
- Elevation: borders by default, one restrained shadow token only for modals and floating presentation controls.
- Motion: 150–200ms color/opacity/transform transitions, disabled under `prefers-reduced-motion`.

### 4.2 Signature Visual Language

- Create an original vector `BrandMark` from simple SVG geometry: a shield silhouette containing a negative-space medical cross and a short monitoring pulse/signal line.
- Use deep forest teal for the sidebar and login brand panel.
- Use citron only for selected navigation, highlighted range, and restrained emphasis.
- Use thin borders, asymmetrical section compositions, and grouped surfaces rather than a grid of identical KPI cards.
- Use subtle shield/monitoring-line geometry only on the login panel and empty/supporting areas; no stock photography or generated imagery.
- Keep semantic icon + text labels together so color is never the sole status cue.

### 4.3 Reusable Components and States

Implement consistent variants for:

- Primary, secondary, quiet, and destructive buttons.
- Text, password, search, select, and number inputs.
- Navigation items and notification controls.
- Status badges with icon + label.
- Data tables with mobile card/list adaptations.
- Alert records.
- Temperature reading and range indicator.
- Modal forms and confirmation dialog.
- Empty states for filtered results.
- Inline validation and `aria-live` success/error feedback.
- Skeleton/loading styling in the design system, even though local state should normally load immediately; use a brief hydration-safe loading surface only if localStorage initialization requires it.

## 5. Shared Data Model and Business Rules

### 5.1 Core Types

- `TemperatureRecord`: id, ISO timestamp, temperature or `null`, status (`within`, `below`, `above`, `unavailable`), source (`sensor` or `manual`), and scenario origin.
- `InventoryItem`: id, name, quantity, minimumStock, createdAt, updatedAt.
- `AlertRecord`: id, deduplication key, type (`temperature-high`, `temperature-low`, `stock-low`, `stock-out`, `reading-outdated`), title, message, related entity/value, guidance, startedAt, resolvedAt or `null`, and status (`active` or `resolved`).
- `DeviceState`: connection (`online` or `offline`), lastSuccessfulReadingAt, currentReadingId, disconnectedAt.
- `AuthState`: signed-in flag and fixed demonstration user profile.
- `DemoState`: current scenario and whether the presentation panel is open.

### 5.2 Canonical Seed Data

- Temperature readings at 9:00–10:00 AM: 4.6, 5.1, 5.4, 5.1, 5.8, 5.6, and 5.2°C.
- Configured illustrative range: 2–8°C.
- Inventory:
  - Medicine A 50 / 10
  - Medicine B 8 / 10
  - Medicine C 25 / 5
  - Medicine D 40 / 10
  - Medicine E 32 / 10
  - Medicine F 45 / 10
  - Vaccine A 30 / 5
  - Vaccine B 3 / 5
  - Vaccine C 20 / 5
  - Vaccine D 25 / 5
  - Vaccine E 18 / 5
  - Vaccine F 24 / 5
- Initial derived state: device online, latest reading 5.2°C within range, 12 registered supplies, 2 low-stock supplies, 0 out-of-stock supplies, and 2 active stock alerts.
- Use a fixed, clearly labeled demonstration date/context so timestamps do not misleadingly imply live clinical monitoring.

### 5.3 Derived Status Rules

Inventory status:

- `quantity === 0` → Out of Stock.
- `quantity > 0 && quantity <= minimumStock` → Low Stock.
- `quantity > minimumStock` → Sufficient Stock.

Temperature status:

- `< 2` → Below range.
- `> 8` → Above range.
- `2–8` inclusive → Within range.
- Device offline → current condition is unavailable/outdated; retain the last successful value only as historical context and never label it current.

All dashboard summaries are selectors over shared state; no duplicate hardcoded counts.

### 5.4 Alert Lifecycle and Deduplication

- Create at most one active alert per condition key (for example, `stock-low:item-id` or `temperature-high:storage-1`).
- Resolve the previous active alert when its underlying condition returns to normal, preserving it in chronological history.
- If a resolved condition later recurs, create a new historical alert instance.
- Going offline creates one active outdated/unavailable-reading alert and freezes the “last successful reading” timestamp.
- Reconnecting resolves the connectivity alert and appends a fresh normal reading (5.2°C unless another temperature scenario is then selected).
- Updating inventory immediately re-evaluates stock alerts and all dashboard/alert counts.
- Never provide a dismiss action for an active condition.

## 6. Application Shell and Navigation

### Login State

- Login is the unauthenticated fifth page.
- Demo credentials: `staff@bantaylunas.demo` / `bantay123`.
- Also provide a clearly labeled “Use demo account” action that fills the form; the user still activates “Sign in.”
- Validate empty fields and incorrect credentials with field-level messages.
- Password show/hide control uses an icon plus accessible name.
- Successful sign-in opens Monitoring Dashboard and announces success.

### Authenticated Shell

- Desktop sidebar width approximately 240px with brand, four destinations, compact device summary, user details, logout, and the safety notice.
- Navigation labels: Overview, Temperature History, Inventory, Alerts.
- Selected item: citron background, forest text, restrained 10px radius.
- Header: page title/context, demo-data label, notification button with derived unread/active count, and compact user control.
- Notification button navigates to Alerts.
- Logout returns to Login without deleting persisted demo data.
- Mobile: compact brand/header plus fixed bottom navigation with four 44px-minimum targets and safe-area padding. Main content includes bottom padding so navigation never overlaps it.
- Tablet: collapse the permanent sidebar and use the mobile/tablet header and bottom navigation.
- Demo controls remain a presentation utility, not a sixth page or normal navigation item.

## 7. Page Specifications

### 7.1 Login

- Asymmetrical desktop split: approximately 55% forest brand story panel / 45% warm ivory login area.
- Brand panel includes original mark, wordmark, tagline, concise system description, small “temperature • inventory • alerts” capability line, and subtle geometric monitoring artwork.
- Form surface includes “Welcome back,” demo context, username/email, password, show/hide, sign in, demo-fill action, and authorized-personnel notice.
- Mobile stacks a compact brand introduction above the form and removes nonessential decorative geometry.

### 7.2 Monitoring Dashboard

Header:

- “Monitoring Overview,” concise description, fixed demo date/context, and “Demonstration data” indicator.

Top composition:

- Dominant `StorageMonitor` occupying the wider column.
- Latest valid temperature shown as 5.2°C in normal state.
- Explicit current status, configured 2–8°C range, last successful timestamp, and device communication state.
- Horizontal labeled low / acceptable / high range with a position marker and accessible text equivalent.
- Offline variant replaces “current temperature” emphasis with “Current reading unavailable,” then shows “Last successful: 5.2°C at …” and temporary manual-recording guidance.
- Adjacent compact summary rail for device status, registered supplies, low/out-of-stock count, and active alerts. Avoid four matching KPI tiles; vary grouping and use a vertical definition-list treatment.

Middle:

- Responsive recent-temperature SVG line chart with subtle gridlines, 2–8°C shaded acceptable region, eucalyptus line, marked points, axis labels, and keyboard/focusable data-point tooltips.
- A compact inventory overview table/list showing selected supplies with quantity, minimum, and derived status.
- “View Inventory” navigates to Inventory.

Bottom:

- Two or three most relevant active/recent alert records with semantic icons, timestamp, status, and concise guidance.
- “View All Alerts” navigates to Alerts.
- Persistent prototype safety notice.

### 7.3 Temperature History

- Heading, explanatory copy, latest successful reading panel, and device status.
- Filters: start date, end date, and status (`all`, `within`, `below`, `above`, `unavailable`), with a clear/reset action.
- History chart uses the same SVG chart component with range band and point styling for normal/below/above records.
- Records table columns: Date and Time, Temperature, Status, Source.
- Mobile uses stacked record rows rather than forcing an unreadable desktop table.
- Offline state adds a prominent information/warning notice that no current reading is available; the historical last reading is explicitly marked outdated.
- Empty filtered result state explains that no records match and offers “Clear filters.”
- No export, analytics, or predictive controls.

### 7.4 Inventory Management

- Heading, concise description, and primary “Add Supply” action.
- Summary strip derived from state: total, sufficient, low, and out of stock.
- Search by supply name and status filter.
- Desktop/tablet table: Medical Supply, Available Quantity, Minimum Stock Level, Stock Status, Actions.
- Mobile: card/list rows with quantity/minimum pairs and an action menu/stack.
- Actions:
  - Add Supply opens modal.
  - Edit Supply opens the same modal prefilled.
  - Update Quantity opens a focused quantity modal.
- Add/Edit modal fields only: name, available quantity, minimum stock level.
- Quantity modal includes current quantity and one nonnegative quantity input.
- Validation: trimmed nonempty unique name (case-insensitive), integers only, quantities/minimums `>= 0`, clear field errors, first invalid field focus.
- Save updates shared state, closes modal, announces success, and recalculates summaries and alerts.
- Cancel closes without mutation.
- No delete action unless needed to undo a newly added record; to stay within requested scope, omit deletion.

### 7.5 Alerts

- Heading, explanation, derived active alert count, and filter controls.
- Filters: all types, temperature, inventory, connectivity; and all/active/resolved status.
- Chronological list with semantic icon, title, explanation, related reading/item, timestamp, active/resolved label, and safe action guidance.
- Active warnings are visually stronger but not dismissible.
- Resolved records show resolution time and remain available as history.
- Empty state for filter combinations.
- Guidance text is limited to:
  - Verify the storage temperature.
  - Review the affected supply quantity.
  - Check device connectivity.
  - Refer to established storage procedures.
- Include the prototype safety notice; never recommend discarding, administering, or approving supplies.

## 8. Presentation-Only Demonstration Controls

Implement a discreet floating “Demo controls” button visible only after login. It opens a compact right-side drawer/panel labeled “Presentation controls — not part of the production workflow.”

Scenario groups:

- Temperature: Normal 5.2°C, High 9.5°C, Low 1.0°C.
- Connectivity: Interrupt connection, Restore connection.
- Inventory scenarios: Set Medicine B/Vaccine B low, set a selected seed item out of stock, replenish affected seed items.
- Data: Reset all demo data.

Behavior:

- Applying a temperature scenario while online appends a new record with a deterministic incremented demonstration timestamp, updates current status, and creates/resolves alerts.
- Temperature controls are disabled while offline, with an explanation.
- Interruption marks the current reading unavailable but does not fabricate a zero reading.
- Restoration appends a fresh 5.2°C sensor reading and resolves the connectivity warning.
- Inventory scenarios use the same reducer actions as normal quantity updates.
- Reset requires confirmation, restores seed data and filters, preserves the current signed-in state, and announces completion.

## 9. Responsive Behavior

Breakpoints will be driven by content rather than device labels, with explicit checks at 1440×900, 1280×800, 768×1024, and 390×844.

- `>= 1024px`: permanent 240px sidebar, multi-column dashboard, full tables.
- `768–1023px`: compact top header + bottom navigation, reduced margins, two-column sections where space permits, horizontally compact table or list treatment.
- `< 768px`: single-column hierarchy; temperature and connection state first, alerts second, inventory essentials next; card/list records instead of dense tables.
- Content gutters: roughly 32px desktop, 24px tablet, 16px mobile.
- Touch targets: minimum 44×44px for primary controls and navigation.
- Modals become near-full-width bottom-sheet-like panels on mobile while retaining dialog semantics.
- Charts keep readable axes and may reduce tick density, never overflow the viewport.
- Fixed bottom navigation includes safe-area inset and corresponding page padding.

## 10. Accessibility, Safety, and Content Requirements

- Add a skip-to-content link.
- Use landmarks (`header`, `nav`, `main`, `aside`) and one clear `h1` per page.
- All icon-only controls receive accessible names and visible tooltips where useful.
- Keyboard focus is clearly visible using an accessible citron/teal focus ring.
- Modal focus is moved inside on open, trapped while open, returned to trigger on close, and dismissible with Escape unless a save is in progress.
- Form labels remain visible; placeholders are supplementary only.
- Status always combines icon, wording, and semantic color.
- Charts have text summaries/data tables available to assistive technology.
- Toast/status feedback uses `aria-live="polite"`; validation uses linked error descriptions.
- Respect reduced-motion preference.
- Include the disclaimer: “BantayLunas is a monitoring support prototype and does not replace established healthcare procedures or professional judgment.”
- Add an illustrative-range note: “The 2°C–8°C range shown here is for demonstration only. Actual storage requirements depend on the product and applicable healthcare guidance.”
- Never present stale data as current and never imply medical certification.

## 11. Styling and Metadata Work

- Expand `src/index.css` with Google Font imports first, then theme tokens, base styles within `@layer base`, component utilities, focus handling, tabular numerals, scrollbar refinements, and reduced-motion support.
- Update `.figma/make/site.json` metadata to use the BantayLunas title, description, English language, noindex if appropriate for the prototype, and accessibility bypass-link setting.
- Keep the existing Vite setup and managed development server unchanged.

## 12. Implementation Sequence

1. Install `lucide-react`; define types, seed data, selectors, reducer, persistence, and alert synchronization.
2. Establish CSS tokens, typography, logo, primitives, and shared accessibility patterns.
3. Build Login and authenticated application shell/navigation.
4. Build the signature Storage Monitor, dashboard summaries, SVG chart, inventory preview, and recent alerts.
5. Build Temperature History filters/chart/table and stale-reading treatment.
6. Build Inventory search/filter/table/mobile list and add/edit/update modals with validation.
7. Build Alerts filtering and chronological active/resolved records.
8. Add presentation-only demo controls and wire every scenario through shared reducer actions.
9. Refine responsive layouts and mobile navigation/dialog behavior.
10. Update prototype metadata and conduct final interaction/accessibility review.

## 13. Verification Strategy

### Automated/repository checks

- Run the repository formatter using `npm run format` (the existing script invokes oxfmt).
- Run `npm run build` once after the broad implementation because this is a multi-file application change; resolve TypeScript/build errors introduced by the work.
- Do not start a second development server.

### Functional state checks

Verify from a fresh reset:

1. Empty and incorrect login submissions show accessible errors.
2. Demo credentials sign in; logout returns to Login.
3. All four authenticated navigation destinations work on desktop and mobile layouts.
4. Initial counts are 12 supplies, 2 low-stock items, 0 out-of-stock items, and 2 active alerts.
5. Search and status filters return correct inventory records and empty states.
6. Add/edit/update forms reject negatives, invalid integers, duplicate/blank names, and save valid changes.
7. Quantity changes immediately update item status, inventory summaries, dashboard values, and alert records.
8. Normal/high/low scenarios append correct readings and create or resolve one deduplicated temperature alert.
9. Going offline marks the reading unavailable/outdated, preserves the last successful timestamp, and creates one connectivity alert.
10. Reconnection adds a fresh reading and resolves the connectivity alert.
11. Temperature date/status filters and alert type/status filters work.
12. Reset restores the canonical data and derived counts.
13. Refresh restores persisted prototype state.

### Visual and accessibility review

- Inspect layouts at 1440×900, 1280×800, 768×1024, and 390×844.
- Confirm no horizontal page overflow, clipped dialogs, overlapped bottom navigation, truncated status text, or unreadable chart/table content.
- Confirm keyboard-only navigation, focus order, focus return from dialogs, Escape handling, and visible focus indicators.
- Confirm status communication uses text/icons as well as color and that semantic foreground/background pairs meet WCAG AA for normal text.
- Confirm active problems cannot be dismissed and stale temperature data is never labeled current.
- Confirm every visible button performs a meaningful action.

## 14. Acceptance Checklist

Implementation is complete only when:

- All five approved pages exist and are visually coherent.
- The custom BantayLunas identity, palette, typography, and signature Storage Monitor are present.
- The app is navigable and responsive across the four target viewport sizes.
- Authentication, inventory operations, filters, demo scenarios, alerts, and local reset/persistence work.
- Shared counts and statuses remain consistent on every page.
- Offline data is honestly represented as unavailable/outdated.
- Active alerts are deduplicated and resolve only when the underlying condition is corrected.
- Accessibility, ethical, privacy, and safety notices are implemented.
- No out-of-scope module or nonfunctional control is introduced.
- Formatting and production build complete successfully.
