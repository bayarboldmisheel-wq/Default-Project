import type { ReactNode } from 'react';

export function ProgressBar({
  value,
  total,
  tone = 'ink',
  showLabel = false,
}: {
  value: number;
  total: number;
  tone?: 'ink' | 'mint' | 'yellow' | 'pink';
  showLabel?: boolean;
}) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return (
    <div className={`progress-wrap ${showLabel ? 'with-label' : ''}`}>
      <div
        className={`progress-bar tone-${tone}`}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Явц ${pct}%`}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      {showLabel && <span className="progress-label">{pct}%</span>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  sub,
  icon,
  tone = 'yellow',
  compact = false,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  icon: ReactNode;
  tone?: 'yellow' | 'pink' | 'mint' | 'peri' | 'lav' | 'coral';
  compact?: boolean;
}) {
  return (
    <div className={`stat-tile ${compact ? 'compact' : ''}`}>
      <div className="stat-tile-main">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {sub && <span className="stat-sub">{sub}</span>}
      </div>
      <div className={`stat-tile-rail tone-${tone}`}>{icon}</div>
    </div>
  );
}
