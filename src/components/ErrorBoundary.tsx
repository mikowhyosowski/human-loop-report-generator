import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './ui';

interface Props {
  children: ReactNode;
  onReset?: () => void;
}

interface State {
  error: Error | null;
}

/** Granica błędów: przechwytuje wyjątki renderowania i pokazuje czytelny fallback zamiast białego ekranu. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="text-4xl" aria-hidden="true">⚠️</p>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Coś poszło nie tak podczas renderowania
          </h1>
          <p className="max-w-md font-mono text-xs text-red-600 dark:text-red-400">{this.state.error.message}</p>
          <Button
            variant="primary"
            onClick={() => {
              this.setState({ error: null });
              this.props.onReset?.();
            }}
          >
            Wyczyść stan i zacznij od nowa
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
