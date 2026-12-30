import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStudio } from '../../../store/store';
import { useQuery } from '../../../hooks/useQuery';
import {
  assignmentSlotLabel,
  reportTime,
  current,
  covers,
  type Assignment,
} from '../../workspace/work';
import { Panel, StatusBadge } from '../../../components/ui/ui';
import { Button } from '../../../components/ui/controls/Fields';
import type { Context } from '../assignmentViewModel';
import { AssignmentMember } from './AssignmentMember';
import { Plan } from './AssignmentPlan';
import { Pending } from './AssignmentFeedback';

export function Crew({
  scope,
  allow = true,
  changed,
}: {
  scope: Context;
  allow?: boolean;
  changed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { data: studio } = useStudio();
  const path = new URLSearchParams();
  if (scope.projectId) path.set('projectId', scope.projectId);
  if (scope.eventId) path.set('eventId', scope.eventId);
  const { data, error, loading, reload } = useQuery<{ items: Assignment[] }>(
    'assignments/project/' + scope.projectId,
  );
  const [last, created] = useState('');
  const rows =
    data?.items
      .filter(current)
      .filter((a) => !scope.eventId || covers(a, scope.eventId)) || [];
  const slots = (a: Assignment) =>
    a.intervals.filter((i) => !scope.eventId || scope.eventId === i.eventId);
  return (
    <Panel
      title="Work Assignments"
      action={
        allow && (
          <Button className="btn primary" onClick={() => setOpen(true)}>
            Add crew
          </Button>
        )
      }
    >
      {open && (
        <Plan
          mode="create"
          scope={scope}
          close={() => setOpen(false)}
          done={(id) => {
            created(id);
            setOpen(false);
            reload();
            changed?.();
          }}
        />
      )}
      {last && (
        <Link className="text-accent underline" to={'/assignments/' + last}>
          Open saved assignment
        </Link>
      )}
      {loading || error ? (
        <Pending error={error} reload={reload} />
      ) : rows.length ? (
        rows.map((a) => (
          <Link
            key={a._id}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 hover:text-accent"
            to={'/assignments/' + a._id}
          >
            <div>
              <strong>
                <AssignmentMember item={a} />
              </strong>{' '}
              · {a.role}
              <p className="text-xs text-muted">
                {!scope.eventId &&
                  a.scope.kind === 'booking' &&
                  !a.scope.eventId &&
                  !a.previousId &&
                  'Whole booking · '}
                {slots(a)
                  .map(
                    (i) =>
                      i.name +
                      ' · ' +
                      assignmentSlotLabel(studio, a, i) +
                      (i.allDay ? '' : ' · Report ' + reportTime(i)),
                  )
                  .join(' / ')}
              </p>
            </div>
            <StatusBadge>{a.status}</StatusBadge>
          </Link>
        ))
      ) : (
        <p className="text-muted">No current staffing requirements.</p>
      )}
      <Link
        className="text-sm text-accent underline"
        to={'/assignments?' + path}
      >
        All assignments and history (
        {data?.items.filter((a) => !scope.eventId || covers(a, scope.eventId))
          .length || 0}
        )
      </Link>
    </Panel>
  );
}

export { LoadProject } from './AssignmentProjectLoader';
