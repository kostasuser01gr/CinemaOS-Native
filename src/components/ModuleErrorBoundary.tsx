import { Component, type ReactNode } from "react";

interface Props { children: ReactNode; }
interface State { hasError: boolean; error?: Error; }

export class ModuleErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error("[CinemaOS] Module load error:", error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          data-testid="module-error-fallback"
          style={{
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            height: "100%", gap: 12,
          }}
        >
          <div style={{ color: "#e05c5c", fontSize: 13, letterSpacing: "0.04em" }}>
            Module failed to load
          </div>
          <div style={{ color: "#3b4466", fontSize: 11 }}>
            {this.state.error?.message ?? "Unknown error"}
          </div>
          <button
            data-testid="module-error-retry"
            onClick={() => this.setState({ hasError: false })}
            style={{
              marginTop: 4, padding: "6px 16px",
              background: "#1c2035", border: "1px solid #2a3050",
              color: "#8899cc", borderRadius: 4, cursor: "pointer", fontSize: 12,
            }}
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <div data-testid="module-error-boundary" style={{ display: "contents" }}>
        {this.props.children}
      </div>
    );
  }
}
