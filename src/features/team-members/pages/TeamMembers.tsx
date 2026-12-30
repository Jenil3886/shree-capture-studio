import { LoadingRows } from '../../../components/ui/loading/LoadingSkeleton';
import { PageTitle } from '../../../components/ui/ContextIcon';
import {
  FilterBar,
  choice,
  updateQuery,
} from '../../../components/navigation/FilterBar';
import { useAccount } from '../../auth/account';
import { useQuery } from '../../../hooks/useQuery';
import { professions } from '../professions';
import { businessDay } from '../../../utils/businessDay';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStudio } from '../../../store/store';
import { dateLabel } from '../../../utils/dates';
import { Button } from '../../../components/ui/controls/Fields';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import './members.css';
import { MemberForm, Choices } from '../components/MemberEditor';
import {
  State,
  Avatar,
  memberSkills,
  Availability,
} from '../components/memberPresentation';
import { type Person, types } from '../teamMemberModel';
import { useCurrentMember } from '../hooks/useCurrentMember';

type Directory = {
  total: number;
  roles: string[];
  date: string;
  items: (Person & { availability: string; rosterName: string })[];
};

export default function TeamMembers() {
  const current = useCurrentMember();
  const { role } = useStudio();
  const { session } = useAccount();
  const canCreate =
    role === 'owner' ||
    (role === 'custom' &&
      session.access?.members?.scope === 'all' &&
      session.access.members.create);
  const [adding, add] = useState(false);
  const [params, setParams] = useSearchParams();
  const get = (name: string) => params.get(name) || '';
  const page = Math.max(1, Number(get('page')) || 1),
    size = get('size') || '25';

  const query = new URLSearchParams(params);
  if (!get('date')) query.set('date', businessDay());
  const { data, error, loading, reload } = useQuery<Directory>(
    'members?' + query,
  );
  const navigate = useNavigate();
  function change(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (name !== 'page') next.delete('page');
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }
  function clear() {
    setParams({ size }, { replace: true });
  }
  const filters = ['q', 'role', 'type', 'status', 'availability', 'date'].some(
    (k) => get(k),
  );
  const start = (page - 1) * Number(size);

  return (
    <div className="members grid min-w-0 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <PageTitle icon="team">Team Members</PageTitle>
          <p className="mt-1 text-sm text-muted">
            People, skills and availability
          </p>
        </div>
        {canCreate && (
          <Button className="btn primary gap-2" onClick={() => add(true)}>
            <span aria-hidden>＋</span>Add Team Member
          </Button>
        )}
      </header>
      {adding && (
        <MemberForm
          close={() => add(false)}
          saved={(id) => navigate('/team-members/' + id)}
        />
      )}
      <section
        aria-label="Team directory"
        className="min-w-0 rounded-lg border border-line bg-surface"
      >
        <div className="p-3">
          <FilterBar
            label="Search members"
            placeholder="Search members or skills"
            maxLength={100}
            values={Object.fromEntries(params)}
            onChange={(patch) =>
              setParams(updateQuery(params, patch), { replace: true })
            }
            fields={[
              choice(
                'role',
                'Skill or professional role',
                [...professions, ...(data?.roles || [])],
                undefined,
                true,
              ),
              choice('type', 'Member type', types),
              choice('status', 'Member status', ['active', 'inactive'], (v) =>
                v === 'active' ? 'Active' : 'Inactive',
              ),
              choice('availability', 'Availability', [
                'Available',
                'Booked',
                'Unavailable',
              ]),
              { key: 'date', label: 'Check availability on', date: true },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 pb-3 text-xs text-muted">
          <span role="status">
            {loading
              ? 'Updating…'
              : data
                ? data.total + ' ' + (data.total === 1 ? 'member' : 'members')
                : ''}
          </span>
          <span>
            Availability · {dateLabel(data?.date || businessDay())} IST
          </span>
        </div>
        {error ? (
          <State error={error} reload={reload} />
        ) : loading || !data ? (
          <LoadingRows
            label="Loading team members…"
            columns={['2fr', '1.3fr', '1fr', '1fr', '1fr', '0.7fr']}
            pagination
          />
        ) : !data.items.length ? (
          <div className="space-y-2 p-8 text-center">
            <h2>{filters ? 'No matching members' : 'No team members yet'}</h2>
            {filters ? (
              <Button onClick={clear}>Clear filters</Button>
            ) : (
              <p className="text-muted">
                Add your first team member to start the directory.
              </p>
            )}
          </div>
        ) : (
          <table aria-busy={loading} className="member-table">
            <thead>
              <tr>
                {[
                  'Member',
                  'Skills',
                  'Member type',
                  'Status',
                  'Availability',
                  'Profile',
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m.id}>
                  <td>
                    <Link
                      state={{ directoryQuery: params.toString() }}
                      to={'/team-members/' + m.id}
                      className="flex items-center gap-3 hover:text-accent"
                    >
                      <Avatar {...current(m)} />
                      <span className="min-w-0">
                        <strong className="block font-semibold">
                          {current(m).name}
                        </strong>
                        <span className="block text-xs text-muted">
                          {m.phone || m.email}
                          {current(m).name !== m.rosterName && (
                            <span className="block">
                              Roster · {m.rosterName}
                            </span>
                          )}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {memberSkills(m)
                        .slice(0, 2)
                        .map((r) => (
                          <span
                            className="rounded border border-line px-1.5 py-0.5 text-xs"
                            key={r}
                          >
                            {r}
                          </span>
                        ))}
                      {memberSkills(m).length > 2 && (
                        <span className="text-xs text-muted">
                          +{memberSkills(m).length - 2}
                        </span>
                      )}
                      {!memberSkills(m).length && (
                        <span className="text-muted">No skills set</span>
                      )}
                    </div>
                  </td>
                  <td>
                    {m.type}
                    <span className="block text-xs text-muted">
                      {m.studioRole}
                    </span>
                  </td>
                  <td className="text-muted">
                    {m.active ? 'Active' : 'Inactive'}
                  </td>
                  <td>
                    {m.active ? (
                      <Availability value={m.availability} />
                    ) : (
                      <span aria-label="Not applicable">—</span>
                    )}
                  </td>
                  <td>
                    <Link
                      className="inline-flex min-h-10 items-center gap-1 font-medium text-accent hover:underline"
                      aria-label={'View ' + m.name}
                      state={{ directoryQuery: params.toString() }}
                      to={'/team-members/' + m.id}
                    >
                      View{' '}
                      <span className="size-4">
                        <WorkspaceIcon name="arrow" />
                      </span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.total > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3 text-sm">
            <span className="text-muted">
              {start + 1}–{start + data.items.length} of {data.total}
            </span>
            <div className="flex items-center gap-2">
              <span className="hidden text-muted sm:inline">Rows per page</span>
              <div className="w-20">
                <Choices
                  label="Rows per page"
                  options={['10', '25', '50']}
                  value={size}
                  change={(v) => change('size', v)}
                />
              </div>
              <Button
                disabled={loading || page === 1}
                onClick={() => change('page', String(page - 1))}
              >
                Previous
              </Button>
              <Button
                disabled={loading || start + Number(size) >= data.total}
                onClick={() => change('page', String(page + 1))}
              >
                Next
              </Button>
            </div>
          </footer>
        )}
      </section>
    </div>
  );
}

export { MemberProfile } from './MemberProfile';
