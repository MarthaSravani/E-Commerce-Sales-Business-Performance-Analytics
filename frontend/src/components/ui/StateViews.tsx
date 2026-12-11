import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingGrid({ cards = 4 }: { cards?: number }) {
  return (
    <div className="flex flex-col gap-gutter-xl animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="h-28 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between"
          >
            <div className="h-3 w-24 bg-light-surface-container rounded" />
            <div className="h-7 w-32 bg-light-surface-container rounded" />
            <div className="h-3 w-28 bg-light-surface-container rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <div className="lg:col-span-8 h-72 bg-light-surface-container-lowest border border-light-outline-variant rounded" />
        <div className="lg:col-span-4 h-72 bg-light-surface-container-lowest border border-light-outline-variant rounded" />
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="bg-light-error-container border border-light-error/30 text-light-on-error-container rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md"
    >
      <div className="flex items-center gap-gutter-md">
        <AlertCircle className="w-5 h-5 shrink-0" />
        <div>
          <p className="font-title text-title-md">Unable to load analytics data</p>
          <p className="font-body text-body-sm">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-md"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title = 'No matching records',
  description = 'Try broadening your active date range, region, segment, or category filters.',
  onReset,
}: {
  title?: string;
  description?: string;
  onReset?: () => void;
}) {
  return (
    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-section flex flex-col items-center justify-center text-center gap-gutter-md">
      <div className="w-10 h-10 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface-variant">
        <Inbox className="w-5 h-5" />
      </div>
      <div className="max-w-md flex flex-col gap-gutter-xs">
        <h3 className="font-title text-title-lg text-light-on-surface">{title}</h3>
        <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
      </div>
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="px-gutter-lg py-1.5 rounded-sm bg-accent text-on-accent font-label text-label-md hover:bg-on-accent-container"
        >
          Reset Filters
        </button>
      )}
    </div>
  );
}
