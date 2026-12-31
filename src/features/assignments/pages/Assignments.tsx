import { useRouteQuery } from '../../../hooks/useRouteQuery';
import { LoadingRows } from '../../../components/ui/loading/LoadingSkeleton';
import { PageTitle } from '../../../components/ui/ContextIcon';
import {
  FilterBar,
  choice,
  namedChoice,
  range,
  updateQuery,
} from '../../../components/navigation/FilterBar';
import { ProjectPicker } from '../../../components/forms/ProjectPicker';
import { useAccount } from '../../auth/account';
import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useStudio } from '../../../store/store';
import { Staffing } from '../components/Staffing';
import { crewTotal } from '../../bookings/crew';
import { businessDay } from '../../../utils/businessDay';
import { useQuery } from '../../../hooks/useQuery';
import {
  assignmentSlotLabel,
  reportTime,
  type Assignment,
} from '../../workspace/work';
import { dateLabel } from '../../../utils/dates';
import { StatusBadge } from '../../../components/ui/ui';
import { Button } from '../../../components/ui/controls/Fields';
import { Option, Select } from '../../../components/ui/controls';
import './assignments.css';
import { Plan } from '../components/AssignmentPlan';
import { views, states } from '../assignmentViewModel';
import { AssignmentMember } from '../components/AssignmentMember';
import { Pending } from '../components/AssignmentFeedback';

export default function Assignments() {
  const [params, set] = useSearchParams(),
    nav = useNavigate();
  const { data, role, recordsPending } = useStudio();
  const scoped = role === 'custom';
  const { session } = useAccount();
  const projects = [
    ...data.bookings,
    ...data.shoots.map((s) => ({ events: [s] })),
  ];

  const [open, show] = useState(false);
  const get = (k: string) => params.get(k) || '';
  const page = Number(get('page') || 1),
    size = Number(get('size') || 25);
  const {
    data: list,
    error,
    loading,
    reload,
  } = useRouteQuery<{
    items: Assignment[];
    total: number;
    roles: string[];
  }>('assignments?' + params);
  function apply(patch: Record<string, string>) {
    const next = updateQuery(params, patch);
    if ('projectId' in patch && patch.projectId !== get('projectId'))
      next.delete('eventId');
    if ('view' in patch) next.delete('status');
    if (patch.status) next.delete('view');
    set(next, { replace: true });
  }
  const change = (key: string, value: string) => apply({ [key]: value });
  const filtered = [
    'q',
    'memberId',
    'projectId',
    'role',
    'status',
    'from',
    'to',
    'kind',
    'eventId',
  ].some((k) => get(k));
  const team = data.settings.team;
  const booking = data.bookings.find(
    (b) => b.id === get('projectId') && crewTotal(b.events),
  );
  const roster = useQuery<{ items: Assignment[] }>(
    booking ? 'assignments/project/' + booking.id : '',
  );
  return (
    <div className="stack work-index">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <PageTitle icon="assignment">Work Assignments</PageTitle>
          <p className="text-sm text-muted">
            Crew planning and reservations · IST
          </p>
        </div>
        {(!scoped || session.access?.assignments?.plan) && (
          <Button
            className="btn primary"
            disabled={recordsPending}
            onClick={() => show(true)}
          >
            New assignment
          </Button>
        )}
      </header>
      {booking && (
        <Staffing
          booking={booking}
          items={roster.loading ? undefined : roster.data?.items}
          error={roster.error}
        />
      )}
      {open && !recordsPending && (
        <Plan
          mode="create"
          close={() => show(false)}
          done={(id) =>
            nav('/assignments/' + id, {
              state: { assignmentQuery: params.toString() },
            })
          }
        />
      )}
      <div className="flex flex-wrap gap-1 border-b border-line pb-2">
        {views.map((v, i) => (
          <button
            type="button"
            className="rounded-md px-3 py-2 text-sm text-muted hover:bg-surface-hover aria-pressed:bg-selected aria-pressed:font-semibold aria-pressed:text-selected-ink"
            key={v}
            aria-pressed={get('view') === (i ? v : '')}
            onClick={() => change('view', i ? v : '')}
          >
            {v}
          </button>
        ))}
      </div>
      <FilterBar
        label="Search assignments"
        placeholder="Search assignments"
        maxLength={100}
        values={Object.fromEntries(params)}
        onChange={apply}
        fields={[
          namedChoice('memberId', 'Member', team),
          {
            key: 'projectId',
            label: 'Project',
            options: data.projectTitle
              ? [{ value: get('projectId'), label: data.projectTitle }]
              : [],
            control: (value, change) => (
              <ProjectPicker value={value} onValueChange={change} />
            ),
          },
          choice(
            'role',
            'Role / Required Skill',
            list?.roles || [],
            undefined,
            true,
          ),
          choice('status', 'Status', states),
          choice('kind', 'Work type', ['booking', 'shoot', 'editing'], (k) =>
            k === 'shoot'
              ? 'Standalone shoot'
              : k === 'editing'
                ? 'Editing'
                : 'Booking',
          ),
          ...range(),
          ...(get('eventId')
            ? [
                {
                  key: 'eventId',
                  label: 'Event',
                  hidden: true,
                  options: projects.flatMap((p) =>
                    p.events.map((e) => ({ value: e.id, label: e.name })),
                  ),
                },
              ]
            : []),
        ]}
      />
      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="work-row work-labels">
          <span>Project / scope</span>
          <span>Member / role</span>
          <span>Schedule / venue</span>
          <span>Status</span>
        </div>
        {error ? (
          <Pending error={error} reload={reload} />
        ) : loading || !list ? (
          <LoadingRows
            label="Loading assignments…"
            columns={['2fr', '1fr', '1fr', '1fr', '1fr']}
            pagination
          />
        ) : !list.total ? (
          <p className="p-6 text-center text-muted">
            {filtered
              ? 'No assignments match your search or filters.'
              : get('view')
                ? 'No assignments in this view.'
                : 'No assignments yet.'}
          </p>
        ) : (
          list.items.map((a) => {
            if (a.editing)
              return (
                <Link
                  className="work-row border-t border-line hover:bg-surface-hover"
                  key={a._id}
                  state={{ assignmentQuery: params.toString() }}
                  to={'/delivery/' + a.scope.projectId + '?tab=Assignments'}
                >
                  <div>
                    <strong>{a.project}</strong>
                    <p>Editing · {a.editing.name}</p>
                  </div>
                  <div>
                    <strong>
                      <AssignmentMember item={a} />
                    </strong>
                    <p>{a.role}</p>
                  </div>
                  <div>
                    Due {dateLabel(a.editing.due)}
                    <p>
                      {a.editing.accepted} / {a.editing.quantity}{' '}
                      {a.editing.unit} accepted
                    </p>
                  </div>
                  <StatusBadge>{a.status}</StatusBadge>
                </Link>
              );
            const s =
              a.intervals.find(
                (s) =>
                  (!get('eventId') || get('eventId') === s.eventId) &&
                  s.end.slice(0, 10) >=
                    (get('from') ||
                      (['Upcoming', 'Today'].includes(get('view'))
                        ? businessDay()
                        : '')),
              ) || a.intervals[0];
            return (
              <Link
                key={a._id}
                className="work-row border-t border-line hover:bg-surface-hover focus-visible:outline-offset-[-2px]"
                state={{ assignmentQuery: params.toString() }}
                to={'/assignments/' + a._id}
              >
                <div>
                  <strong>{a.project}</strong>
                  <p>
                    {a.scope.kind === 'shoot'
                      ? 'Standalone shoot'
                      : a.scope.eventId
                        ? s?.name
                        : (a.previousId
                            ? 'Booking coverage'
                            : 'Whole booking') +
                          ' · ' +
                          a.intervals.length +
                          (a.intervals.length === 1
                            ? ' function'
                            : ' functions')}
                  </p>
                </div>
                <div>
                  <strong className={!a.memberId ? 'text-accent' : ''}>
                    <AssignmentMember item={a} />
                  </strong>
                  <p>{a.role}</p>
                </div>
                <div>
                  {s && assignmentSlotLabel(data, a, s)}
                  <p>
                    {s && !s.allDay && 'Report ' + reportTime(s) + ' · '}
                    {s?.venue || 'Venue TBC'}
                  </p>
                </div>
                <StatusBadge>{a.status}</StatusBadge>
              </Link>
            );
          })
        )}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm text-muted">
          <span>
            {loading ? '…' : (list?.total ?? '…')}{' '}
            {list?.total === 1 ? 'assignment' : 'assignments'}
          </span>
          <div className="flex items-center gap-2">
            <Select
              aria-label="Rows"
              value={String(size)}
              onValueChange={(v) => change('size', v)}
            >
              {['10', '25', '50'].map((n) => (
                <Option key={n} value={n}>
                  {n}
                </Option>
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

export { AssignmentDetails } from './AssignmentDetails';
