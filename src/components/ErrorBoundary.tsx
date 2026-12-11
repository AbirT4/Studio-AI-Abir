import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

const CHUNK_RELOAD_TS_KEY = 'abirstudio_chunk_reload_at';

function isDynamicImportError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk')
  );
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
      isChunkError: isDynamicImportError(error),
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
    if (isDynamicImportError(error)) {
      try {
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_TS_KEY) || '0');
        const now = Date.now();
        if (!Number.isFinite(lastReload) || now - lastReload > 15_000) {
          sessionStorage.setItem(CHUNK_RELOAD_TS_KEY, String(now));
          window.location.reload();
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  private handleRecover = () => {
    if (this.state.isChunkError) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, errorMessage: '', isChunkError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/40 dark:bg-red-950/20">
          <h3 className="text-sm font-semibold text-red-800 dark:text-red-300">
            {this.state.isChunkError
              ? 'Page update required'
              : 'Something went wrong in this workspace'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-red-700 dark:text-red-400">
            {this.state.isChunkError
              ? 'A new update or network interruption prevented loading this module. Click below to refresh.'
              : this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={this.handleRecover}
            className="mt-4 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] cursor-pointer"
          >
            {this.state.isChunkError ? 'Refresh App' : 'Reload Section'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
