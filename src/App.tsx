import { AppShell } from "./components/AppShell";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ToastRegion } from "./components/ToastRegion";
import { AlertsPage } from "./pages/AlertsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { InventoryPage } from "./pages/InventoryPage";
import { LoginPage } from "./pages/LoginPage";
import { TemperatureHistoryPage } from "./pages/TemperatureHistoryPage";
import { AppStateProvider, useAppState } from "./state/AppState";

function Application() {
  const { data } = useAppState();
  if (!data.isAuthenticated) {
    return (
      <>
        <LoginPage />
        <ToastRegion />
      </>
    );
  }

  const pages = {
    dashboard: <DashboardPage />,
    temperature: <TemperatureHistoryPage />,
    inventory: <InventoryPage />,
    alerts: <AlertsPage />,
  };

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <AppShell>{pages[data.page]}</AppShell>
      <ToastRegion />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppStateProvider>
        <Application />
      </AppStateProvider>
    </ErrorBoundary>
  );
}
