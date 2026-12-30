import type { CSSProperties } from 'react';
import './loading-skeleton.css';

export function SkeletonLine({ width = '100%' }: { width?: string }) {
  return (
    <span
      className="loading-skeleton-line"
      style={{ inlineSize: width }}
      aria-hidden="true"
    />
  );
}

const sequence = (count: number) => Array.from({ length: count }, (_, i) => i);

export function LoadingRows({
  label,
  columns,
  rows = 5,
  pagination = false,
}: {
  label: string;
  columns: readonly string[];
  rows?: number;
  pagination?: boolean;
}) {
  return (
    <div className="loading-skeleton" role="status">
      <span className="sr-only">{label}</span>
      <div
        className="loading-skeleton-table"
        style={{ '--loading-columns': columns.join(' ') } as CSSProperties}
        aria-hidden="true"
      >
        {sequence(rows).map((row) => (
          <div className="loading-skeleton-row" key={row}>
            {columns.map((_, column) => (
              <SkeletonLine key={column} width={column ? '72%' : '88%'} />
            ))}
          </div>
        ))}
      </div>
      {pagination && (
        <div className="loading-skeleton-pagination" aria-hidden="true">
          <SkeletonLine width="7rem" />
        </div>
      )}
    </div>
  );
}

export function LoadingCards({
  label,
  count = 4,
}: {
  label: string;
  count?: number;
}) {
  return (
    <div className="loading-skeleton" role="status">
      <span className="sr-only">{label}</span>
      <div className="loading-skeleton-cards" aria-hidden="true">
        {sequence(count).map((card) => (
          <div key={card} className="loading-skeleton-card">
            <SkeletonLine width="75%" />
            <SkeletonLine width="45%" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadingCalendar() {
  return (
    <div className="loading-skeleton" role="status">
      <span className="sr-only">Loading shoot calendar…</span>
      <div className="loading-skeleton-calendar" aria-hidden="true">
        {sequence(35).map((day) => (
          <div key={day}>
            <SkeletonLine width={day % 3 === 0 ? '66%' : '24%'} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadingProfile({ label }: { label: string }) {
  return (
    <div className="loading-skeleton" role="status">
      <span className="sr-only">{label}</span>
      <div className="loading-skeleton-profile" aria-hidden="true">
        <span className="loading-skeleton-avatar" />
        <div>
          <SkeletonLine width="min(12rem, 90%)" />
          <SkeletonLine width="min(8rem, 60%)" />
        </div>
      </div>
      <div className="loading-skeleton-tabs" aria-hidden="true">
        {sequence(4).map((tab) => (
          <SkeletonLine key={tab} width="4rem" />
        ))}
      </div>
      <LoadingCards label="Loading details…" count={3} />
    </div>
  );
}
