import { SkeletonLine } from '../../../components/ui/loading/LoadingSkeleton';
import { PageTitle } from '../../../components/ui/ContextIcon';
import {
  FilterBar,
  choice,
  namedChoice,
  range,
  updateQuery,
} from '../../../components/navigation/FilterBar';
import { ClientPicker } from '../../sales/sales';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAccount } from '../../auth/account';
import { businessDay } from '../../../utils/businessDay';
import { useQuery } from '../../../hooks/useQuery';
import { useStudio } from '../../../store/store';
import { StatusBadge } from '../../../components/ui/ui';
import { Button } from '../../../components/ui/controls/Fields';
import { Select, Option } from '../../../components/ui/controls';
import './editing.css';
import { type List, dates } from '../editingModel';
import { EditDialog } from '../components/EditingDialog';
import { Progress, Loading } from '../components/EditingFeedback';

// View names are available before the server returns their counts.
const initialViews = [
  'All jobs',
  'Booking-based',
  'Standalone',
  'Unassigned',
  'In progress',
  'Awaiting review',
  'Overdue',
  'Delivered',
  'On hold',
  'Cancelled',
];
const columns = [
  'Job / client',
  'Deliverables',
  'Editors',
  'Progress',
  'Next due',
  'Stage',
];

export default function Editing() {
  const { data, role, recordsPending } = useStudio(),
    nav = useNavigate();
  const [p, set] = useSearchParams();
  const get = (k: string) => p.get(k) || '';
  const { session } = useAccount();
  const grant = session.access?.delivery;
  const editor =
    role === 'editor' || (role === 'custom' && grant?.scope !== 'all');
  const canCreate =
    !editor &&
    (role !== 'custom' ||
      (grant?.create && session.access?.clients?.scope === 'all'));
  const search = new URLSearchParams(p);
  search.delete('new');
  const {
    data: list,
    error,
    reload,
    loading,
  } = useQuery<List>('editing?' + search);
  const view = get('view') || 'All jobs',
    page = Number(get('page') || 1),
    size = Number(get('size') || 25);
  const change = (key: string, v: string) => {
    const q = new URLSearchParams(p);
    q.delete('page');
    if (v) q.set(key, v);
    else q.delete(key);
    set(q, { replace: true });
  };
  return (
    <div className="ed stack">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <PageTitle icon="clapperboard">Editing &amp; Delivery</PageTitle>
          <p className="text-sm text-muted">
            {editor
              ? 'Your assigned work'
              : 'Production queue · ' +
                businessDay().split('-').reverse().join(' / ')}
          </p>
        </div>
        {canCreate && (
          <Button
            className="btn primary"
            disabled={recordsPending}
            onClick={() => change('new', '1')}
          >
            New Editing Job
          </Button>
        )}
      </header>
      {get('new') && canCreate && !recordsPending && (
        <EditDialog
          mode="create"
          client={get('clientId')}
          close={() => change('new', '')}
          done={(id) => nav('/delivery/' + id, { replace: true })}
        />
      )}
      <div className={editor ? 'ed-counts editor-counts' : 'ed-counts'}>
        {['All jobs', 'In progress', 'Awaiting review', 'Overdue', 'Delivered']
          .filter((v) => !editor || v !== 'Delivered')
          .map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => change('view', v)}
            >
              <span>{v}</span>
              <strong
                className={
                  v === 'Overdue' && list?.counts[v] ? 'text-danger' : ''
                }
              >
                {list?.counts[v] ?? '–'}
              </strong>
            </button>
          ))}
      </div>
      <div className="ed-tabs">
        {(list ? Object.keys(list.counts) : initialViews)
          .filter(
            (v) =>
              !editor ||
              ![
                'Booking-based',
                'Standalone',
                'Unassigned',
                'Delivered',
                'Cancelled',
              ].includes(v),
          )
          .map((v) => (
            <button
              key={v}
              aria-pressed={v === view}
              onClick={() => change('view', v)}
            >
              {v}
            </button>
          ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar
          label="Search editing jobs"
          placeholder="Search jobs, clients, services…"
          values={Object.fromEntries(p)}
          onChange={(patch) => set(updateQuery(p, patch), { replace: true })}
          fields={[
            ...(get('bookingId')
              ? [
                  {
                    key: 'bookingId',
                    label: 'Booking',
                    hidden: true,
                    options: data.bookings.map((b) => ({
                      value: b.id,
                      label: b.events[0]?.name || 'Selected booking',
                    })),
                  },
                ]
              : []),
            ...(!editor
              ? [
                  {
                    ...namedChoice('clientId', 'Client', data.clients),
                    control: (value: string, change: (v: string) => void) => (
                      <ClientPicker
                        value={value}
                        label="Client"
                        empty="All"
                        onChange={(c) => change(c?.id || '')}
                      />
                    ),
                  },
                  namedChoice('member', 'Editor', data.settings.team),
                ]
              : []),
            choice('service', 'Service', list?.services || []),
            {
              ...choice('sort', 'Sort jobs', ['Newest', 'Name']),
              empty: 'Deadline',
            },
            ...range('Due from', 'Due through'),
          ]}
        />
      </div>
      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div
          className="ed-list-frame"
          role="region"
          aria-label="Editing jobs"
          aria-busy={loading}
          tabIndex={0}
        >
          {loading && (
            <span role="status" className="sr-only">
              Loading editing jobs…
            </span>
          )}
          <table className="ed-table">
            <thead>
              <tr>
                {columns.map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading &&
                Array.from({ length: 4 }, (_, row) => (
                  <tr key={row} className="ed-placeholder" aria-hidden="true">
                    {columns.map((column, index) => (
                      <td key={column}>
                        <SkeletonLine width={index === 0 ? '85%' : '60%'} />
                      </td>
                    ))}
                  </tr>
                ))}
              {!loading &&
                !error &&
                list?.items.map((j) => (
                  <tr key={j.id}>
                    <td>
                      <Link
                        className="font-semibold hover:text-accent"
                        state={{ editingQuery: p.toString() }}
                        to={'/delivery/' + j.id}
                      >
                        {j.name}
                      </Link>
                      <small>
                        {j.ref} ·{' '}
                        {editor
                          ? 'Assigned'
                          : j.bookingId
                            ? 'Booking'
                            : 'Standalone'}
                      </small>
                      {j.client && j.client !== j.name && (
                        <small>{j.client}</small>
                      )}
                    </td>
                    <td>
                      {j.scope[0] || 'No outputs'}
                      {j.scope.length > 1 && (
                        <small>+ {j.scope.length - 1} more</small>
                      )}
                    </td>
                    <td>
                      {j.editors.join(', ') || '—'}
                      {j.unassigned && <small>Unassigned work</small>}
                    </td>
                    <td>
                      <div className="grid gap-1">
                        {j.progress.map((g) => (
                          <div key={g.unit}>
                            <Progress value={g.completed} total={g.quantity} />
                            {j.progress.length > 1 && <small>{g.unit}</small>}
                          </div>
                        ))}
                        {!j.progress.length && '—'}
                      </div>
                    </td>
                    <td className={j.overdue ? 'text-danger' : ''}>
                      {j.stage === 'Delivered' ? '—' : dates(j.due)}
                      {j.overdue && <small>Overdue</small>}
                    </td>
                    <td>
                      <StatusBadge>{j.stage}</StatusBadge>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {error ? (
            <Loading error={error} reload={reload} />
          ) : !loading && !list?.total ? (
            <div className="p-7 text-center text-muted">
              {['q', 'member', 'clientId', 'service', 'from', 'to'].some((k) =>
                get(k),
              )
                ? 'No jobs match your search or filters.'
                : 'No editing jobs in this view.'}
            </div>
          ) : null}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3 text-sm text-muted">
          <span>
            {list ? list.total + (list.total === 1 ? ' job' : ' jobs') : ''}
          </span>
          <div className="flex items-center gap-2">
            <Select
              aria-label="Rows per page"
              value={String(size)}
              onValueChange={(v) => change('size', v)}
            >
              {['10', '25', '50'].map((v) => (
                <Option key={v}>{v}</Option>
              ))}
            </Select>
            <Button
              disabled={loading || page <= 1}
              onClick={() => change('page', String(page - 1))}
            >
              Previous
            </Button>
            {page}
            <Button
              disabled={loading || page * size >= (list?.total || 0)}
              onClick={() => change('page', String(page + 1))}
            >
              Next
            </Button>
          </div>
        </footer>
      </section>
    </div>
  );
}

export { EditingDetail } from './EditingDetail';
