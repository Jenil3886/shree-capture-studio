import { LoadingProfile } from '../../../components/ui/loading/LoadingSkeleton';
import { PageTitle } from '../../../components/ui/ContextIcon';
import { useAccount } from '../../auth/account';
import TeamPayments from '../../team-payments/pages/TeamPayments';
import { useQuery } from '../../../hooks/useQuery';
import { businessDay } from '../../../utils/businessDay';
import { useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useStudio } from '../../../store/store';
import { dateLabel } from '../../../utils/dates';
import { Button, Tabs } from '../../../components/ui/controls/Fields';
import { DatePicker } from '../../../components/ui/controls';
import { Panel } from '../../../components/ui/ui';
import { MemberForm } from '../components/MemberEditor';
import {
  State,
  Avatar,
  memberSkills,
  Availability,
} from '../components/memberPresentation';
import { MemberAccess } from '../components/MemberAccess';
import { type LeaveGuard, type Profile } from '../teamMemberModel';
import { useCurrentMember } from '../hooks/useCurrentMember';

export function MemberProfile() {
  const guardRef = useRef<LeaveGuard['current']>(null);
  function switchView(next: () => void) {
    if (guardRef.current) guardRef.current(next);
    else next();
  }
  const current = useCurrentMember();
  const { id } = useParams();
  const location = useLocation();
  const [checkDay, check] = useState(businessDay);
  const {
    data: m,
    loading,
    error,
    reload,
  } = useQuery<Profile>('members/' + id);
  const { role } = useStudio();
  const { session } = useAccount();
  const canEdit =
    role === 'owner' ||
    (role === 'custom' &&
      session.access?.members?.edit &&
      m?.revision !== undefined);
  const [tab, setTab] = useState('Overview');
  const [editing, edit] = useState(false);
  if (!m || m.id !== id)
    return error ? (
      <State error={error} reload={reload} />
    ) : (
      <LoadingProfile label="Loading team member profile…" />
    );
  const upcoming = tab === 'Upcoming Assignments';
  const rows = m.work.filter((w) =>
    upcoming
      ? !w.closed && (!w.end || w.end >= m.day)
      : w.closed || (!!w.end && w.end < m.day),
  );
  if (!upcoming) rows.reverse();
  return (
    <div
      className="members grid min-w-0 gap-4 [overflow-wrap:anywhere]"
      aria-busy={loading}
    >
      <Link
        className="w-fit text-sm text-muted hover:underline"
        to={{
          pathname: '/team-members',
          search: location.state?.directoryQuery || '',
        }}
      >
        ← Team Members
      </Link>
      <header className="flex flex-wrap items-center gap-4">
        <Avatar {...current(m)} large />
        <div className="min-w-0 flex-1">
          <PageTitle icon="member">{current(m).name}</PageTitle>
          <p className="text-muted">
            {m.type} · {m.active ? 'Active' : 'Inactive'}
          </p>
        </div>
        {canEdit && (
          <Button
            className="btn primary"
            onClick={() =>
              switchView(() => {
                edit(true);
              })
            }
          >
            Edit Profile
          </Button>
        )}
      </header>
      {editing && (
        <MemberForm
          member={m}
          close={() => edit(false)}
          saved={() => {
            edit(false);
            reload();
          }}
        />
      )}
      <Tabs
        className="profile-tabs"
        label="Member profile"
        value={tab}
        onChange={(next) => {
          if (next !== tab) switchView(() => setTab(next));
        }}
        values={[
          'Overview',
          'Availability',
          ...(role === 'custom'
            ? []
            : ['Work History', 'Upcoming Assignments']),
          ...(role === 'owner' ? ['Rates', 'Payments'] : []),
        ]}
      />
      {tab === 'Rates' || tab === 'Payments' ? (
        <TeamPayments key={tab} member={m.id} rates={tab === 'Rates'} />
      ) : tab === 'Overview' ? (
        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
          <Panel title="Member details">
            <dl className="divide-y divide-line">
              {Object.entries({
                Phone: m.phone,
                Email: m.email,
                'Joining date': m.joined && dateLabel(m.joined),
                'Roster name': m.rosterName,
              }).map(([k, v]) => (
                <div key={k} className="grid grid-cols-[35%_1fr] gap-3 py-2">
                  <dt className="text-muted">{k}</dt>
                  <dd>{v || '—'}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Professional Skills">
            <dl>
              {' '}
              <dd className="flex flex-wrap gap-1.5">
                {memberSkills(m).length
                  ? memberSkills(m).map((label) => (
                      <span
                        key={label}
                        className="rounded-md bg-selected px-2 py-1 text-xs text-selected-ink"
                      >
                        {label}
                      </span>
                    ))
                  : 'Not provided'}
              </dd>
            </dl>
          </Panel>
          {role === 'owner' && (
            <MemberAccess
              guardRef={guardRef}
              key={
                m.id +
                ':' +
                m.revision +
                ':' +
                m.invitation?.id +
                ':' +
                m.account?.accessRoleId
              }
              member={m}
              done={reload}
            />
          )}
          {m.notes && (
            <Panel title="Private notes">
              <p className="whitespace-pre-wrap">{m.notes}</p>
            </Panel>
          )}
        </div>
      ) : tab === 'Availability' ? (
        <Panel title="Availability">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-44">
              <DatePicker
                aria-label="Availability date"
                required
                value={checkDay}
                onValueChange={check}
              />
            </div>
            <Availability
              value={
                m.ambiguous
                  ? 'Review identity'
                  : !m.active
                    ? 'Inactive'
                    : m.unavailable.some(
                          (r) => r.from <= checkDay && checkDay <= r.to,
                        )
                      ? 'Unavailable'
                      : m.work.some(
                            (w) =>
                              !w.closed &&
                              (w.reserved || w.kind === 'Shoot') &&
                              w.date &&
                              w.date <= checkDay &&
                              w.end >= checkDay,
                          )
                        ? 'Booked'
                        : 'Available'
              }
            />
          </div>
          <h3 className="mt-4">Unavailable dates</h3>
          <p className="mb-3 text-muted">
            Dates include both endpoints in Asia/Kolkata. Existing shoots appear
            under Upcoming Assignments.
          </p>
          {m.unavailable.length ? (
            m.unavailable.map((r, i) => (
              <p className="border-t border-line py-3" key={i}>
                {dateLabel(r.from)}
                {r.to !== r.from && ' – ' + dateLabel(r.to)}
              </p>
            ))
          ) : (
            <p>No time off recorded.</p>
          )}
        </Panel>
      ) : (
        <Panel title={tab}>
          {m.ambiguous ? (
            <p>
              Roster identity needs review. Work is hidden to prevent incorrect
              attribution.
            </p>
          ) : rows.length ? (
            rows.map((w) => (
              <div
                className="flex flex-wrap justify-between gap-2 border-b border-line py-3"
                key={w.id}
              >
                <div>
                  <strong>
                    {w.assignmentId ? (
                      <Link
                        className="text-accent hover:underline"
                        to={'/assignments/' + w.assignmentId}
                      >
                        {w.title} ↗
                      </Link>
                    ) : (
                      w.title
                    )}
                  </strong>
                  <p className="text-muted">
                    {w.kind} · {w.description}
                  </p>
                </div>
                <span>{w.date ? dateLabel(w.date) : 'Unscheduled'}</span>
              </div>
            ))
          ) : (
            <p className="text-muted">
              {upcoming
                ? 'No upcoming work assigned.'
                : 'No recorded work yet.'}
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}
