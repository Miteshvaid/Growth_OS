import React from "react";
import { RefreshCw } from "lucide-react";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err) {
    console.error("UI Boundary caught:", err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-bg flex items-center justify-center p-6">
          <div className="bp-card max-w-md w-full p-8 text-center">
            <h1 className="font-display text-xl font-bold text-ink mb-2">Something interrupted this view</h1>
            <p className="text-sm text-ink-muted mb-6">Your saved progress is safe. Reload to continue growing.</p>
            <button
              onClick={() => window.location.reload()}
              className="bp-btn-primary w-full"
            >
              <RefreshCw className="w-4 h-4" /> Reload Bloompath
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
