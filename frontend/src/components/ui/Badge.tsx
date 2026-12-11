import React from 'react';

type Tone = 'success' | 'warning' | 'error' | 'accent' | 'neutral';

const TONE_MAP: Record<Tone, string> = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
  accent: 'bg-accent-container text-on-accent-container',
  neutral: 'bg-light-surface-container text-light-on-surface-variant',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm tabular-nums whitespace-nowrap ${TONE_MAP[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
