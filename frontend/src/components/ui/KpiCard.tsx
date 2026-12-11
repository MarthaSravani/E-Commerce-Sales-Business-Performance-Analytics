interface KpiCardProps {
  label: string;
  value: string;
  subtitle?: string;
  delta?: number | null;
  deltaSuffix?: string;
  badgeText?: string;
  badgeTone?: 'success' | 'error' | 'warning' | 'neutral' | 'accent';
}

export function KpiCard({
  label,
  value,
  subtitle,
  delta,
  deltaSuffix = '',
  badgeText,
  badgeTone,
}: KpiCardProps) {
  let pillText = badgeText;
  let tone = badgeTone;

  if (pillText === undefined && delta !== undefined && delta !== null) {
    const sign = delta > 0 ? '+' : '';
    pillText = `${sign}${delta.toFixed(1)}%${deltaSuffix ? ` ${deltaSuffix}` : ''}`;
    tone = delta >= 0 ? 'success' : 'error';
  }

  const toneClass =
    tone === 'success'
      ? 'bg-success-container text-on-success-container'
      : tone === 'error'
        ? 'bg-light-error-container text-light-on-error-container'
        : tone === 'warning'
          ? 'bg-warning-container text-on-warning-container'
          : tone === 'accent'
            ? 'bg-accent-container text-on-accent-container'
            : 'bg-light-surface-container text-light-on-surface-variant';

  return (
    <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
      <header className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-label text-label-md text-light-on-surface-variant">{label}</h2>
        {pillText && (
          <span className={`px-2 py-0.5 rounded-full font-label text-label-sm tabular-nums whitespace-nowrap ${toneClass}`}>
            {pillText}
          </span>
        )}
      </header>
      <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">{value}</span>
      {subtitle && (
        <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">{subtitle}</span>
      )}
    </article>
  );
}
