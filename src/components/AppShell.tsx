import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Boxes,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  SlidersHorizontal,
  Thermometer,
  UserRound,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { APP_VERSION, DEMO_ACCOUNT } from "../constants/monitoring";
import { getActiveAlerts } from "../logic/alerts";
import { getElapsedSeconds, getLatestSensorReading, isReadingOutdated } from "../logic/temperature";
import { useAppState } from "../state/AppState";
import type { PageId } from "../types";
import { formatDateTime, formatElapsed } from "../utils/formatters";
import { BrandMark } from "./BrandMark";
import { DemoControls } from "./DemoControls";

const NAV_ITEMS: Array<{
  page: PageId;
  label: string;
  mobileLabel: string;
  shortcut: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    page: "dashboard",
    label: "Monitoring Dashboard",
    mobileLabel: "Dashboard",
    shortcut: "Alt+1",
    icon: LayoutDashboard,
  },
  {
    page: "temperature",
    label: "Temperature History",
    mobileLabel: "Temperature",
    shortcut: "Alt+2",
    icon: Thermometer,
  },
  {
    page: "inventory",
    label: "Inventory Management",
    mobileLabel: "Inventory",
    shortcut: "Alt+3",
    icon: Boxes,
  },
  {
    page: "alerts",
    label: "Alerts",
    mobileLabel: "Alerts",
    shortcut: "Alt+4",
    icon: AlertTriangle,
  },
];

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: "Monitoring Dashboard",
  temperature: "Temperature History",
  inventory: "Inventory Management",
  alerts: "Alerts",
};

function getDeviceSubtitle(
  isOnlineAndCurrent: boolean,
  isSimulationRunning: boolean,
  elapsedSeconds: number,
): string {
  if (!isOnlineAndCurrent) {
    return `Reading outdated (${formatElapsed(elapsedSeconds)})`;
  }
  if (isSimulationRunning) {
    return "Live demo simulation active";
  }

  return elapsedSeconds === 0 ? "Updated just now" : `Updated ${formatElapsed(elapsedSeconds)}`;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { data, dispatch, navigateTo, notify, returnContext, clearReturnContext } = useAppState();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoControlsOpen, setDemoControlsOpen] = useState(false);

  const isCollapsed = data.preferences.sidebarCollapsed;
  const alertCount = getActiveAlerts(data).length;
  const latestSensor = getLatestSensorReading(data.temperatures);
  const elapsedSeconds = latestSensor
    ? getElapsedSeconds(latestSensor.timestamp, data.currentDemoTime)
    : 0;
  const isOutdated = isReadingOutdated(latestSensor?.timestamp, data.currentDemoTime);
  const isOnlineAndCurrent = data.deviceOnline && !isOutdated;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);

  // Practical keyboard shortcuts (ignored while typing inside form controls or dialogs).
  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (document.querySelector('[role="dialog"]')) return;

      if (event.key === "/" && data.page === "inventory") {
        event.preventDefault();
        document.getElementById("inventory-search")?.focus();
        return;
      }

      if (!event.altKey || event.ctrlKey || event.metaKey) return;

      const key = event.key.toLowerCase();
      if (key === "1") {
        event.preventDefault();
        navigateTo("dashboard");
      } else if (key === "2") {
        event.preventDefault();
        navigateTo("temperature");
      } else if (key === "3") {
        event.preventDefault();
        navigateTo("inventory");
      } else if (key === "4") {
        event.preventDefault();
        navigateTo("alerts");
      } else if (key === "b") {
        event.preventDefault();
        dispatch({ type: "TOGGLE_SIDEBAR" });
      } else if (key === "p") {
        event.preventDefault();
        setDemoControlsOpen((open) => !open);
      }
    };

    document.addEventListener("keydown", handleShortcuts);
    return () => document.removeEventListener("keydown", handleShortcuts);
  }, [data.page, dispatch, navigateTo]);

  const handleNavigate = (page: PageId) => {
    navigateTo(page);
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    dispatch({ type: "LOGOUT" });
    notify("You have signed out of the demonstration account.", "info");
  };

  return (
    <div className={`app-layout ${isCollapsed ? "app-layout--collapsed" : ""}`}>
      <aside
        className={`sidebar ${isCollapsed ? "sidebar--collapsed" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar__brand">
          {isCollapsed ? (
            <>
              <img
                className="sidebar__collapsed-icon"
                src="/brand/02-icon-mark-reversed.svg"
                alt="BantayLunas"
              />
              <button
                type="button"
                className="sidebar__toggle"
                onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })}
                aria-label="Expand sidebar"
                aria-expanded={false}
                title="Expand sidebar (Alt+B)"
              >
                <PanelLeftOpen />
              </button>
            </>
          ) : (
            <BrandMark variant="sidebar" />
          )}
        </div>

        <nav className="sidebar__nav">
          {!isCollapsed && (
            <div className="nav-label-row">
              <p className="nav-label">Workspace</p>
              <button
                type="button"
                className="sidebar__toggle"
                onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })}
                aria-label="Collapse sidebar"
                aria-expanded={true}
                title="Collapse sidebar (Alt+B)"
              >
                <PanelLeftClose />
              </button>
            </div>
          )}
          {NAV_ITEMS.map(({ page, label, shortcut, icon: Icon }) => (
            <button
              key={page}
              className={`nav-item ${data.page === page ? "is-active" : ""}`}
              onClick={() => handleNavigate(page)}
              aria-current={data.page === page ? "page" : undefined}
              aria-label={
                isCollapsed
                  ? `${label}${page === "alerts" && alertCount > 0 ? ` (${alertCount} active)` : ""}`
                  : undefined
              }
              title={isCollapsed ? `${label} (${shortcut})` : `${label} (${shortcut})`}
            >
              <Icon />
              {!isCollapsed && <span>{label}</span>}
              {page === "alerts" && alertCount > 0 && (
                <span className="nav-count">{alertCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar__bottom">
          <div
            className="device-card"
            title={
              isOnlineAndCurrent
                ? `Simulated sensor online · ${getDeviceSubtitle(true, data.simulation.running, elapsedSeconds)}`
                : `Simulated sensor offline · Reading outdated`
            }
          >
            <span className={`device-dot ${isOnlineAndCurrent ? "" : "is-offline"}`} />
            {!isCollapsed && (
              <div>
                <strong>
                  {isOnlineAndCurrent ? "Simulated sensor online" : "Simulated sensor offline"}
                </strong>
                <span>
                  {getDeviceSubtitle(isOnlineAndCurrent, data.simulation.running, elapsedSeconds)}
                </span>
              </div>
            )}
            {!isCollapsed && (data.deviceOnline ? <Wifi /> : <WifiOff />)}
          </div>

          <button
            type="button"
            className="sidebar-demo"
            onClick={() => setDemoControlsOpen(true)}
            aria-label="Open presentation controls"
            title="Presentation controls (Alt+P)"
          >
            <span className={data.simulation.running ? "is-live" : ""} />
            {!isCollapsed ? (
              "Presentation controls"
            ) : (
              <SlidersHorizontal className="sidebar-demo__icon" />
            )}
          </button>

          <div className="user-card">
            <span className="avatar" title={`${DEMO_ACCOUNT.name} · ${DEMO_ACCOUNT.role}`}>
              {DEMO_ACCOUNT.initials}
            </span>
            {!isCollapsed && (
              <div className="user-card__identity">
                <strong>{DEMO_ACCOUNT.name}</strong>
                <span className="user-card__role">{DEMO_ACCOUNT.role}</span>
              </div>
            )}
            <button
              className="user-card__logout"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut />
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="mobile-brand">
            <BrandMark variant="topbar-compact" />
            <button
              className="icon-button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
            >
              {mobileMenuOpen ? <X /> : <Menu />}
            </button>
          </div>

          <div className="topbar__context">
            <span className="topbar__section">BantayLunas {APP_VERSION}</span>
            <strong>{PAGE_TITLES[data.page]}</strong>
          </div>

          <div className="topbar__actions">
            {data.simulation.running && (
              <button
                type="button"
                className="demo-live-badge"
                onClick={() => setDemoControlsOpen(true)}
                title="Open presentation controls to pause or adjust simulation"
              >
                <Play /> Live demo
              </button>
            )}
            <span className="demo-label">Demonstration data</span>
            <button
              className="notification-button"
              onClick={() =>
                navigateTo("alerts", {
                  alertStatus: "active",
                  fromPage: data.page !== "alerts" ? data.page : undefined,
                  returnLabel:
                    data.page !== "alerts" ? `Back to ${PAGE_TITLES[data.page]}` : undefined,
                })
              }
              aria-label={`${alertCount} active ${alertCount === 1 ? "alert" : "alerts"}`}
              title="View active alerts"
            >
              <Bell />
              {alertCount > 0 && <span>{alertCount}</span>}
            </button>
            <div className="topbar-user">
              <UserRound />
              <span>{DEMO_ACCOUNT.name}</span>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav id="mobile-menu" className="mobile-menu" aria-label="Mobile menu">
              {NAV_ITEMS.map(({ page, label, icon: Icon }) => (
                <button
                  key={page}
                  className={data.page === page ? "is-active" : ""}
                  onClick={() => handleNavigate(page)}
                  aria-current={data.page === page ? "page" : undefined}
                >
                  <Icon /> {label}
                </button>
              ))}
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDemoControlsOpen(true);
                }}
              >
                <SlidersHorizontal /> Presentation controls
              </button>
              <button onClick={handleLogout}>
                <LogOut /> Sign out
              </button>
            </nav>
          )}
        </header>

        <main id="main-content" className="page-content" tabIndex={-1}>
          <div className="page-context">
            <span>
              Simulated time: <strong>{formatDateTime(data.currentDemoTime)} PHT</strong> · Academic
              demonstration
            </span>
            <span>Fictional community health dataset · Not real hardware</span>
          </div>

          {returnContext && returnContext.fromPage !== data.page && (
            <div className="return-bar" role="region" aria-label="Navigation shortcut context">
              <button
                type="button"
                className="return-bar__back"
                onClick={() => navigateTo(returnContext.fromPage)}
              >
                <ArrowLeft /> {returnContext.label}
              </button>
              <button
                type="button"
                className="return-bar__dismiss"
                onClick={clearReturnContext}
                aria-label="Dismiss back bar"
              >
                <X />
              </button>
            </div>
          )}

          {children}

          <footer className="app-footer">
            <p>
              BantayLunas {APP_VERSION} uses fictional demonstration data to illustrate
              storage-temperature and medical inventory monitoring. It collects no patient records,
              is not connected to real hardware, and does not determine medicine or vaccine
              suitability.
            </p>
            <span>
              Healthcare personnel retain professional judgment under established health-center
              procedures.
            </span>
          </footer>
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Mobile primary navigation">
        {NAV_ITEMS.map(({ page, mobileLabel, icon: Icon }) => (
          <button
            key={page}
            className={data.page === page ? "is-active" : ""}
            onClick={() => handleNavigate(page)}
            aria-current={data.page === page ? "page" : undefined}
          >
            <span className="bottom-nav__icon">
              <Icon />
              {page === "alerts" && alertCount > 0 && <i>{alertCount}</i>}
            </span>
            {mobileLabel}
          </button>
        ))}
      </nav>

      {demoControlsOpen && <DemoControls onClose={() => setDemoControlsOpen(false)} />}
    </div>
  );
}
