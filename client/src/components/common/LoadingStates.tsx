import { RitualLogo } from './RitualLogo';

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-[var(--bg-hover)] ${className}`}
      aria-hidden="true"
    />
  );
}

export function FullScreenLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-main)] px-6">
      <RitualLogo size="lg" showTagline />
      <div className="mt-7 h-[2px] w-36 overflow-hidden rounded-full bg-[var(--border-color)]">
        <div className="h-full w-1/2 animate-[pulse_1.1s_ease-in-out_infinite] rounded-full bg-[var(--accent-primary)]" />
      </div>
    </div>
  );
}
