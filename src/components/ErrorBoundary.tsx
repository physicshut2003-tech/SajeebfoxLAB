import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  scope?: 'app' | 'cell';
  cellIndex?: number;
  resetKey?: string | number;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Crash-proof React ErrorBoundary used at both the root App level and around
 * every individual notebook cell / plot output so a math, KaTeX, or Plotly
 * error can never break the surrounding notebook UI.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error && error.message
          ? error.message
          : 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      `[Notebook ErrorBoundary:${this.props.scope ?? 'cell'}]`,
      error,
      info.componentStack
    );
  }

  public componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const scope = this.props.scope ?? 'cell';

    if (scope === 'app') {
      return (
        <div
          role="alert"
          data-testid="app-error-boundary"
          className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--status-error)]/40 p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--status-error)]">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h1 className="text-base font-semibold text-[var(--text-primary)]">
                Notebook UI Recovered from Error
              </h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-mono bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded p-3 break-words">
              {this.state.errorMessage}
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleRecover}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--accent-primary)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-medium transition-opacity cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restore Notebook</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-medium transition-colors cursor-pointer"
              >
                <span>Reload Page</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    const cellLabel =
      typeof this.props.cellIndex === 'number'
        ? `Cell ${this.props.cellIndex + 1}`
        : 'Output';

    return (
      <div
        role="alert"
        data-testid="cell-error-boundary"
        className="rounded-md bg-[var(--bg-surface)] border border-[var(--status-error)]/40 px-4 py-3 flex items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle
            className="w-4 h-4 text-[var(--status-error)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              {cellLabel} display error isolated
            </p>
            <p className="text-xs font-mono text-[var(--status-error)] truncate mt-0.5">
              {this.state.errorMessage}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={this.handleRecover}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-medium transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }
}
