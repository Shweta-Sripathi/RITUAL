interface RitualLogoProps {
  compact?: boolean;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function RitualLogo({
  compact = false,
  showTagline = false,
  size = 'md',
  className = '',
}: RitualLogoProps) {
  const markSize = size === 'lg' ? 26 : size === 'sm' ? 18 : 22;
  const textClass =
    size === 'lg'
      ? 'text-[19px] tracking-[0.26em]'
      : size === 'sm'
      ? 'text-[13px] tracking-[0.22em]'
      : 'text-[15px] tracking-[0.24em]';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Abstract repeated calendar squares mark */}
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 text-[var(--text-primary)]"
      >
        <rect x="2" y="2" width="5.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.24" />
        <rect x="9.25" y="2" width="5.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.58" />
        <rect x="16.5" y="2" width="5.5" height="5.5" rx="1.2" fill="currentColor" />
        <rect x="2" y="9.25" width="5.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.58" />
        <rect x="9.25" y="9.25" width="5.5" height="5.5" rx="1.2" fill="currentColor" />
        <rect x="16.5" y="9.25" width="5.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.78" />
        <rect x="2" y="16.5" width="5.5" height="5.5" rx="1.2" fill="currentColor" />
        <rect x="9.25" y="16.5" width="5.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.38" />
        <rect x="16.5" y="16.5" width="5.5" height="5.5" rx="1.2" fill="currentColor" />
      </svg>

      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-display font-bold uppercase text-[var(--text-primary)] ${textClass}`}
          >
            RITUAL
          </span>
          {showTagline && (
            <span className="mt-1 text-[11px] font-normal tracking-[0.04em] text-[var(--text-secondary)]">
              Progress, by practice.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
