import { AlertTriangle, RefreshCcw, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { DEMO_STORAGE_KEY } from "../constants/monitoring";

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("BantayLunas unexpected UI error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetDemo = () => {
    try {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // Proceed to reload even if storage is restricted
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="error-fallback" role="alert">
        <div className="error-fallback__card">
          <span className="error-fallback__icon">
            <AlertTriangle />
          </span>
          <h1>Something went wrong</h1>
          <p>
            An unexpected display error occurred in the prototype. You can reload the page or reset
            the demonstration data to recover cleanly.
          </p>
          <div className="error-fallback__actions">
            <button type="button" className="button button--primary" onClick={this.handleReload}>
              <RefreshCcw /> Reload application
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={this.handleResetDemo}
            >
              <RotateCcw /> Reset demo data
            </button>
          </div>
        </div>
      </main>
    );
  }
}
