import { PageTitle } from '../../../components/ui/ContextIcon';
import { useAccount } from '../../auth/account';
import TeamPayments from '../../team-payments/pages/TeamPayments';
import { Navigate, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStudio } from '../../../store/store';
import { useQuery } from '../../../hooks/useQuery';
import {
  assignmentSlotLabel,
  reportTime,
  slotLabel,
  isClosed,
  type Assignment,
  type History,
} from '../../workspace/work';
import { Panel, StatusBadge } from '../../../components/ui/ui';
import { Button } from '../../../components/ui/controls/Fields';
import { type Mode } from '../assignmentViewModel';
import { AssignmentMember } from '../components/AssignmentMember';
import { useSave } from '../hooks/useAssignmentSave';
import { Pending } from '../components/AssignmentFeedback';
import { Plan } from '../components/AssignmentPlan';
import { Share } from '../components/AssignmentShare';

export function AssignmentDetails() {
  const { data: studio, role } = useStudio();
  const scoped = role === 'custom';
  const { session } = useAccount();
  const grant = session.access?.assignments;
  const plan = !scoped || (grant?.scope === 'all' && grant.plan);
  const allocate = !scoped || (grant?.scope === 'all' && grant.allocate);
  const approve = !scoped || (grant?.scope === 'all' && grant.approve);
  const cancel = !scoped || (grant?.scope === 'all' && grant.cancel);

  const { state } = useLocation();
  const { id } = useParams(),
    nav = useNavigate();
  const {
    data: a,
    error,
    reload,
  } = useQuery<Assignment & { history: History[] }>('assignments/' + id);
  const [mode, show] = useState<Mode>();
  const { error: failure, busy, save } = useSave();
  if (!a || a._id !== id) return <Pending error={error} reload={reload} />;
  const mine = !!session.memberId && a.memberId === session.memberId;
  const ownWork = scoped
    ? grant?.edit && (grant.scope === 'own' || mine)
    : !session.memberId || mine;
  if (a.editing)
    return (
      <Navigate
        replace
        state={state}
        to={'/delivery/' + a.scope.projectId + '?tab=Assignments'}
      />
    );
  const next = (
    {
      Confirmed: 'In progress',
      'In progress': 'Submitted',
      Submitted: 'Completed',
    } as Record<string, string>
  )[a.status];
  const done = (result: string) => {
    show(undefined);
    if (result !== id) nav('/assignments/' + result);
    else reload();
  };
  const message = [
    a.memberName,
    a.role,
    ...a.intervals.map((i) =>
      [
        i.name,
        assignmentSlotLabel(studio, a, i),
        !i.allDay && 'Report ' + reportTime(i),
        i.venue,
      ]
        .filter(Boolean)
        .join(' · '),
    ),
    a.responsibilities,
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <div className="stack min-w-0 [overflow-wrap:anywhere]">
      <Link
        to={{ pathname: '/assignments', search: state?.assignmentQuery || '' }}
        className="text-accent"
      >
        ← Work Assignments
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <PageTitle icon="assignment">{a.role}</PageTitle>
          {scoped ? (
            <p>{a.project}</p>
          ) : (
            <Link
              className="text-accent hover:underline"
              to={
                a.scope.kind === 'booking'
                  ? '/bookings/' + a.scope.projectId
                  : '/calendar/' + a.scope.projectId
              }
            >
              {a.project} ·{' '}
              {a.scope.kind === 'booking' && !a.scope.eventId
                ? a.previousId
                  ? 'Booking coverage'
                  : 'Whole booking'
                : a.intervals[0].name}
            </Link>
          )}
        </div>
        <StatusBadge>{a.status}</StatusBadge>
      </header>
      {mode && (
        <Plan mode={mode} item={a} close={() => show(undefined)} done={done} />
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Crew & schedule">
          {scoped ? (
            <AssignmentMember item={a} />
          ) : a.memberId ? (
            <Link
              className="font-semibold text-accent"
              to={'/team-members/' + a.memberId}
            >
              <AssignmentMember item={a} /> ↗
            </Link>
          ) : (
            <span>Unassigned</span>
          )}
          {a.intervals.map((i) => (
            <div className="border-t border-line pt-3" key={i.eventId}>
              <strong>
                {i.name}
                {a.accepted?.includes(i.eventId) && ' · Accepted'}
              </strong>
              <p>{assignmentSlotLabel(studio, a, i)}</p>
              <p className="text-sm text-muted">
                {!i.allDay && 'Report ' + reportTime(i) + ' · '}
                {i.venue || 'Venue TBC'}
              </p>
            </div>
          ))}
          {a.responsibilities && <p>Responsibilities · {a.responsibilities}</p>}
          {a.notes && (
            <p className="whitespace-pre-wrap text-muted">
              Internal notes · {a.notes}
            </p>
          )}
          {(plan || allocate || approve || cancel || ownWork) &&
            !isClosed(a) && (
              <div className="actions">
                {allocate && a.status === 'Vacant' && (
                  <Button
                    className="btn primary"
                    onClick={() => show('assign')}
                  >
                    Fill vacancy
                  </Button>
                )}
                {approve && a.status === 'Planned' && (
                  <Button
                    className="btn primary"
                    onClick={() => show('confirm')}
                  >
                    Confirm assignment
                  </Button>
                )}
                {next &&
                  (next === 'Completed' ? approve && !mine : ownWork) && (
                    <Button
                      className="btn primary"
                      disabled={busy}
                      onClick={() =>
                        save(
                          {
                            type: 'advance',
                            id,
                            revision: a.revision,
                            status: next,
                          },
                          done,
                        )
                      }
                    >
                      {next === 'Completed'
                        ? 'Mark complete'
                        : next === 'Submitted'
                          ? 'Submit work'
                          : 'Start work'}
                    </Button>
                  )}
                {approve && !mine && a.status === 'Submitted' && (
                  <Button onClick={() => show('return')}>
                    Return for changes
                  </Button>
                )}
                {plan && ['Vacant', 'Planned'].includes(a.status) && (
                  <Button onClick={() => show('edit')}>Edit plan</Button>
                )}
                {allocate && a.memberId && (
                  <Button onClick={() => show('replace')}>Reassign</Button>
                )}
                {cancel && (
                  <Button onClick={() => show('cancel')}>
                    Cancel assignment
                  </Button>
                )}
              </div>
            )}
          {failure && (
            <p role="alert" className="text-danger">
              {failure}
            </p>
          )}
          {!scoped && a.memberId && !isClosed(a) && (
            <details>
              <summary className="cursor-pointer text-accent">
                Share via WhatsApp
              </summary>
              <Share key={a.revision} message={message} />
            </details>
          )}
        </Panel>
        {!scoped && (
          <Panel title="Assignment history">
            {a.previousId && (
              <Link
                className="text-accent underline"
                to={'/assignments/' + a.previousId}
              >
                Previous assignment
              </Link>
            )}
            {a.nextId && (
              <Link
                className="text-accent underline"
                to={'/assignments/' + a.nextId}
              >
                Replacement assignment
              </Link>
            )}
            {[...a.history].reverse().map((h, i) => (
              <div key={i} className="border-l-2 border-line pl-3 text-sm">
                <strong>{h.status}</strong>
                {h.message !== h.status && <p>{h.message}</p>}
                <p className="text-xs text-muted">
                  {h.actor} ·{' '}
                  {new Date(h.at).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}{' '}
                  IST
                </p>
                {h.before?.map((s) => (
                  <p className="text-xs text-muted" key={s.eventId}>
                    Previously {slotLabel(s)} · {s.venue}
                  </p>
                ))}
              </div>
            ))}
          </Panel>
        )}
      </div>
      {!scoped && a.memberId && (
        <TeamPayments key={a.revision} assignment={a._id} />
      )}
    </div>
  );
}
