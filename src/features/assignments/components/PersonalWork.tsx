import { useState } from 'react';
import '../../iam/components/accessPermissions.css';
import { Link } from 'react-router-dom';
import { businessDay } from '../../../utils/businessDay';
import { useQuery } from '../../../hooks/useQuery';
import { dateLabel } from '../../../utils/dates';
import { money } from '../../../utils/currency';
import { Button } from '../../../components/ui/controls/Fields';

type Task = {
  id: string;
  project: string;
  title: string;
  job?: string;
  due?: string;
  status: string;
  dates: { start: string; end: string }[];
};
type Group = 'today' | 'upcoming' | 'editing' | 'history' | 'payments';
type Work = {
  reserved: boolean;
  size: number;
  counts: Record<Group, number>;
  tasks: Task[];
  shoots: boolean;
  edits: boolean;
  payments: { date: string; net: number }[] | null;
  unavailable: { from: string; to: string }[] | null;
};

export function PersonalWork() {
  const [pages, setPages] = useState<Partial<Record<Group, number>>>({});
  const query = new URLSearchParams(
    Object.entries(pages)
      .filter(([, n]) => n > 1)
      .map(([k, n]) => [k, String(n)]),
  ).toString();
  const { data, error, loading, reload } = useQuery<Work>(
    'my-work' + (query ? '?' + query : ''),
  );
  if (loading) return <p role="status">Loading your work…</p>;
  if (error || !data)
    return (
      <div role="alert">
        Could not load your work. <Button onClick={reload}>Retry</Button>
      </div>
    );
  const today = businessDay();
  const pending = data.tasks.filter(
    (t) => !['Submitted', 'Completed'].includes(t.status),
  );
  const shoots = pending
    .flatMap((t) => t.dates.map((d) => ({ ...t, ...d })))
    .sort((a, b) => a.start.localeCompare(b.start));
  const reserved = data.reserved;
  const pager = (group: Group) => {
    const page = pages[group] ?? 1,
      total = data.counts[group],
      last = Math.max(1, Math.ceil(total / data.size));
    if (!total && page === 1) return null;
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>
          {total} total
          {last > 1 || page > 1 ? ' · Page ' + page + ' of ' + last : ''}
        </span>
        {(page > 1 || last > 1) && (
          <>
            <Button
              aria-label={'Previous ' + group + ' page'}
              disabled={page <= 1}
              onClick={() =>
                setPages({ ...pages, [group]: Math.min(page - 1, last) })
              }
            >
              Previous
            </Button>
            <Button
              aria-label={'Next ' + group + ' page'}
              disabled={page >= last}
              onClick={() => setPages({ ...pages, [group]: page + 1 })}
            >
              Next
            </Button>
          </>
        )}
      </div>
    );
  };
  const current = shoots.filter(
    (t) => t.start.slice(0, 10) <= today && t.end.slice(0, 10) >= today,
  );
  const editing = pending
    .filter((t) => t.job)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const blocked = data.unavailable?.some(
    (period) => period.from <= today && today <= period.to,
  );
  function list(
    group: Group,
    title: string,
    allowed: boolean,
    rows: (Task & { start?: string })[],
  ) {
    return (
      <section
        className="iam-preview-card stack bg-panel self-start [overflow-wrap:anywhere]"
        key={title}
      >
        <h3>{title}</h3>
        {!allowed ? (
          <p className="text-sm text-muted">No permission to view this work.</p>
        ) : !rows.length ? (
          <p className="text-sm text-muted">
            {title === 'Submitted & completed'
              ? 'No submissions yet.'
              : 'No assigned work.'}
          </p>
        ) : (
          rows.map((t, i) => (
            <div
              className="grid gap-1 border-t border-line pt-2"
              key={t.id + i}
            >
              <strong id={'work-' + t.id + '-' + i}>{t.project}</strong>
              <span>
                {t.title} · {t.status}
              </span>
              {t.start ? (
                <small>
                  {dateLabel(t.start.slice(0, 10))} · {t.start.slice(11, 16)}
                </small>
              ) : (
                t.job && (
                  <small>
                    {t.due
                      ? (t.due < today ? 'Overdue · ' : 'Due ') +
                        dateLabel(t.due)
                      : 'No deadline set'}
                  </small>
                )
              )}
              <Link
                className="text-sm text-accent"
                aria-describedby={'work-' + t.id + '-' + i}
                to={
                  t.job
                    ? '/delivery/' + t.job + '?tab=Assignments'
                    : '/assignments/' + t.id
                }
              >
                {t.job ? 'Open editing task' : 'Open assignment'} ↗
              </Link>
            </div>
          ))
        )}
        {allowed && pager(group)}
      </section>
    );
  }
  return (
    <section aria-label="My work" className="stack">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>My work</h2>
        <Button
          onClick={() => {
            setPages({});
            reload();
          }}
        >
          Refresh my work
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list('today', 'Today’s shoots', data.shoots, current)}
        {list(
          'upcoming',
          'Upcoming assignments',
          data.shoots,
          shoots.filter((t) => t.start.slice(0, 10) > today),
        )}
        {list('editing', 'Editing & deadlines', data.edits, editing)}
        {list(
          'history',
          'Submitted & completed',
          data.shoots || data.edits,
          data.tasks.filter((t) =>
            ['Submitted', 'Completed'].includes(t.status),
          ),
        )}
        <section className="iam-preview-card stack bg-panel self-start [overflow-wrap:anywhere]">
          <h3>Availability today</h3>
          <p>
            {blocked
              ? 'Marked unavailable'
              : reserved
                ? 'Booked for a shoot'
                : !data.unavailable
                  ? 'Availability unavailable'
                  : !data.shoots
                    ? 'No time off recorded · shoot schedule restricted'
                    : 'No assignments scheduled today'}
          </p>
        </section>
        <section className="iam-preview-card stack bg-panel self-start [overflow-wrap:anywhere]">
          <h3>My payments</h3>
          {!data.payments ? (
            <p className="text-sm text-muted">
              No permission to view payments.
            </p>
          ) : !data.payments.length ? (
            <p className="text-sm text-muted">No payments recorded.</p>
          ) : (
            data.payments.map((p, i) => (
              <p key={i}>
                {dateLabel(p.date)} · {money(p.net / 100)}
              </p>
            ))
          )}
          {data.payments && pager('payments')}
        </section>
      </div>
    </section>
  );
}
