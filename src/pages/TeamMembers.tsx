import {
  IndividualAccess,
  type Personal,
} from '../components/IndividualAccess';
import { PageTitle } from '../components/ContextIcon';
import { FilterBar, choice, updateQuery } from '../components/FilterBar';
import MemberProfessional from './MemberProfessional';
import { useAccount } from '../data/account';
import { resize } from '../data/profilePhoto';
import TeamPayments from './TeamPayments';
import { useQuery, professions, businessDay } from '../data/directory';
import { useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { studioRequest } from '../data/api';
import { useStudio } from '../data/store';
import { dateLabel } from '../data/model';
import {
  Button,
  Input,
  Textarea,
  Checkbox,
  Tabs,
} from '../components/controls/Fields';
import { Select, Option, DatePicker } from '../components/controls';
import { Dialog, DialogActions, Field, Panel } from '../components/ui';
import PasswordConfirmation from '../components/PasswordConfirmation';
import WorkspaceIcon from '../components/WorkspaceIcon';
import {
  builtInRoleNames,
  useAccessDirectory,
  type AccessTemplate,
} from '../data/accessRoles';
import {
  AccessPreview,
  PermissionMatrix,
} from '../components/AccessPermissions';
import { AssignAccessRole } from './AccessRoleManager';
import './members.css';

const types = ['Internal', 'Freelancer', 'External collaborator'];
type Period = { from: string; to: string };
type Person = {
  id: string;
  name: string;
  photo?: string;
  phone: string;
  email: string;
  type: string;
  studioRole?: string;
  skillLabels?: string[];
  roles: string[];
  skills: string[];
  active: boolean;
};
function memberSkills(m: Person) {
  return m.skillLabels ?? [...new Set([...m.roles, ...m.skills])];
}
type Account = {
  email: string;
  role: string;
  roleName?: string;
  memberId?: string;
  accessRoleId?: string;
  status?: string;
};
type MemberInvitation = {
  id: string;
  email: string;
  role: string;
  roleName?: string;
  status: string;
  delivery?: string;
  expiresAt: string;
};
type RoleDraft = Pick<AccessTemplate, 'name' | 'description' | 'grants'>;
type AccessChoice = {
  personal?: Personal;
  value: string;
  revision?: number;
  draft?: RoleDraft;
};
const defaultAccessChoice = { value: 'editor' };

function accessRoleInput(choice: AccessChoice) {
  if (choice.personal) return { role: 'custom', personal: choice.personal };
  if (choice.draft) return { role: 'custom', roleDraft: choice.draft };
  if (choice.value.startsWith('template/'))
    return { role: 'custom', templateId: choice.value.slice(9) };
  if (choice.value.startsWith('custom/'))
    return {
      role: 'custom',
      accessRoleId: choice.value.slice(7),
      accessRoleRevision: choice.revision,
    };
  return { role: choice.value };
}

function readyToInvite(choice: AccessChoice) {
  return choice.draft
    ? !!choice.draft.name.trim()
    : choice.value !== 'template/custom';
}

function recommendTemplate(roles: string[], type: string) {
  const priorities: [string, RegExp][] = [
    ['co-owner', /\bco[ -]?owner\b/i],
    ['studio-manager', /\b(studio manager|manager)\b/i],
    ['accountant', /\b(accountant|accounts|bookkeeper)\b/i],
    ['portfolio-editor', /\bportfolio editor\b/i],
    ['video-editor', /\b(video editor|editing|editor)\b/i],
    ['cinematographer', /\b(cinematograph\w*|videograph\w*|video)\b/i],
    ['photographer', /\bphotograph\w*\b/i],
  ];
  for (const role of roles)
    for (const [id, pattern] of priorities) if (pattern.test(role)) return id;
  return type.toLowerCase() === 'freelancer' ? 'freelancer' : undefined;
}

function AccessRoleField({
  choice,
  change,
  responsibilities,
  memberType,
}: {
  choice: AccessChoice;
  change: (choice: AccessChoice) => void;
  responsibilities: string[];
  memberType: string;
}) {
  const directory = useAccessDirectory(true);
  const inventory = directory.data?.inventory ?? [];
  const templates = directory.data?.templates ?? [];
  const saved = (directory.data?.roles ?? []).filter(
    ({ archived, kind, protected: locked }) =>
      !archived && kind === 'role' && !locked,
  );
  const template = templates.find(
    ({ id }) => choice.value === 'template/' + id,
  );
  const savedRole = saved.find(({ _id }) => choice.value === 'custom/' + _id);
  const recommended = templates.find(
    ({ id }) => id === recommendTemplate(responsibilities, memberType),
  );
  const source = template ?? savedRole;
  function pick(value: string) {
    const selected = saved.find(({ _id }) => value === 'custom/' + _id);
    const startBlank = value === 'template/custom';
    change({
      value,
      ...(selected && { revision: selected.revision }),
      ...(startBlank && { draft: { name: '', description: '', grants: {} } }),
    });
  }
  return (
    <div className="stack">
      <Field label="Studio access role">
        <select
          className="input"
          value={choice.value}
          onChange={(event) => pick(event.target.value)}
        >
          <optgroup label="Built-in roles">
            {['editor', 'portfolio-editor', 'manager'].map((role) => (
              <option key={role} value={role}>
                {builtInRoleNames[role]}
              </option>
            ))}
          </optgroup>
          {!!templates.length && (
            <optgroup label="Role templates">
              {templates.map(({ id, name }) => (
                <option key={id} value={'template/' + id}>
                  {id === 'portfolio-editor' ? name + ' template' : name}
                </option>
              ))}
            </optgroup>
          )}
          {!!saved.length && (
            <optgroup label="Saved custom roles">
              {saved.map(({ _id, name }) => (
                <option key={_id} value={'custom/' + _id}>
                  {name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </Field>
      {directory.loading && (
        <p role="status" className="text-sm text-muted">
          Loading role templates…
        </p>
      )}
      {directory.error && (
        <p role="alert" className="text-sm">
          {directory.error}{' '}
          <Button type="button" onClick={directory.reload}>
            Retry
          </Button>
        </p>
      )}
      {recommended &&
        !choice.personal &&
        'template/' + recommended.id !== choice.value && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted">
              Recommended for these responsibilities
            </p>
            <Button
              type="button"
              onClick={() => pick('template/' + recommended.id)}
            >
              Use {recommended.name}
            </Button>
          </div>
        )}
      {source?.description && (
        <p className="text-sm text-muted">{source.description}</p>
      )}
      {savedRole && savedRole.revision !== choice.revision && (
        <p role="alert">This role changed. Select it again before sending.</p>
      )}
      {choice.draft ? (
        <>
          <Field label="Custom role name">
            <Input
              value={choice.draft.name}
              maxLength={80}
              required
              onChange={(event) =>
                change({
                  ...choice,
                  draft: { ...choice.draft!, name: event.target.value },
                })
              }
            />
          </Field>
          <PermissionMatrix
            inventory={inventory}
            grants={choice.draft.grants}
            change={(grants) =>
              change({ ...choice, draft: { ...choice.draft!, grants } })
            }
            reset={() =>
              change({
                ...choice,
                draft: { ...choice.draft!, grants: source?.grants ?? {} },
              })
            }
          />
        </>
      ) : source && directory.data ? (
        <IndividualAccess
          source={source}
          directory={directory.data}
          value={choice.personal}
          change={(personal) => change({ ...choice, personal })}
        />
      ) : (
        <AccessPreview inventory={inventory} role={choice.value} />
      )}
    </div>
  );
}
type Profile = Person & {
  unavailable: Period[];
  joined: string;
  revision: number;
  notes?: string;
  editorSlot?: boolean;
  canEnableEditor?: boolean;
  account?: Account;
  invitation?: MemberInvitation;
  day: string;
  rosterName: string;
  ambiguous: boolean;
  work: {
    assignmentId?: string;
    reserved?: boolean;
    id: string;
    title: string;
    description: string;
    kind: string;
    date: string;
    end: string;
    closed: boolean;
  }[];
};
type Directory = {
  total: number;
  roles: string[];
  date: string;
  items: (Person & { availability: string; rosterName: string })[];
};
function State({ error, reload }: { error?: string; reload: () => void }) {
  return error ? (
    <div role="alert" className="panel flex items-center justify-between gap-3">
      <p>{error}</p>
      <Button onClick={reload}>Retry</Button>
    </div>
  ) : (
    <div role="status" className="panel grid gap-3">
      <span className="sr-only">Loading members</span>
      {[1, 2, 3, 4].map((n) => (
        <div
          key={n}
          className="h-12 rounded-md bg-surface-muted motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}
function Avatar({
  name,
  photo,
  large = false,
}: {
  name: string;
  photo?: string;
  large?: boolean;
}) {
  const size = large ? 'size-16 text-lg' : 'size-9 text-xs';
  return photo ? (
    <img
      alt=""
      src={photo}
      className={size + ' shrink-0 rounded-full object-cover'}
    />
  ) : (
    <span
      aria-hidden
      className={
        size +
        ' grid shrink-0 place-items-center rounded-full bg-selected font-semibold text-selected-ink'
      }
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((x) => x[0])
        .join('')
        .toUpperCase() || '+'}
    </span>
  );
}
function Availability({ value }: { value: string }) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ' +
        (value === 'Available'
          ? 'bg-success-surface text-success'
          : value === 'Booked'
            ? 'bg-selected text-selected-ink'
            : 'bg-surface-muted text-muted')
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}
function Choices({
  label,
  options,
  value,
  change,
  all,
}: {
  label: string;
  options: string[];
  value: string;
  change: (v: string) => void;
  all?: string;
}) {
  return (
    <Select aria-label={label} value={value} onValueChange={change}>
      {all && <Option value="">{all}</Option>}
      {options.map((o) => (
        <Option key={o} value={o}>
          {o}
        </Option>
      ))}
    </Select>
  );
}
// Overlay only the signed-in member's verified identity. Roster edits still use the member record.
function useCurrentMember() {
  const { session } = useAccount();
  return (m: { id: string; name: string; photo?: string }) =>
    session.memberId === m.id
      ? { name: session.name || m.name, photo: session.photo ?? m.photo }
      : m;
}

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
        {loading || !data ? (
          <State error={loading ? undefined : error} reload={reload} />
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

function MemberInvitationControls({
  member,
  done,
}: {
  member: Profile;
  done: () => void;
}) {
  const { notify } = useAccount();
  const [choice, choose] = useState<AccessChoice>(defaultAccessChoice);
  const [adjusting, adjust] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invitation = member.invitation;
  if (!member.active || !member.email)
    return (
      <p className="text-sm text-muted">
        Studio access requires an active profile with an email address.
      </p>
    );
  if (invitation && invitation.status !== 'revoked' && !adjusting) {
    const delivery =
      invitation.delivery === 'sent'
        ? 'Accepted by the email provider'
        : invitation.delivery === 'failed'
          ? 'Delivery failed'
          : 'Provider acceptance pending';
    return (
      <div className="grid gap-2 text-sm">
        <p>
          {invitation.email} ·{' '}
          {invitation.roleName ?? builtInRoleNames[invitation.role]}
        </p>
        <p>
          {delivery} · Expires {new Date(invitation.expiresAt).toLocaleString()}
        </p>
        <Button
          type="button"
          disabled={
            busy ||
            invitation.email.toLowerCase() !== member.email.trim().toLowerCase()
          }
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await studioRequest(
                'team/invitations/' +
                  encodeURIComponent(invitation.id) +
                  '/resend',
                {},
              );
              notify({
                kind: 'success',
                text: 'The email provider accepted the invitation.',
              });
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : 'Could not resend the invitation.',
              );
            } finally {
              setBusy(false);
              done();
            }
          }}
        >
          Resend invitation
        </Button>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <Button
          type="button"
          disabled={
            busy ||
            invitation.email.toLowerCase() !== member.email.trim().toLowerCase()
          }
          onClick={() => adjust(true)}
        >
          Change invitation role
        </Button>
        <Link className="underline" to="/team">
          Manage invitation
        </Link>
      </div>
    );
  }
  return (
    <div className="grid gap-2">
      {adjusting && (
        <p className="text-sm text-muted">
          Changing the role sends a new invitation and retires the previous
          link.
        </p>
      )}
      <AccessRoleField
        choice={choice}
        change={choose}
        memberType={member.type}
        responsibilities={[member.studioRole ?? '', ...memberSkills(member)]}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="btn primary"
          disabled={!readyToInvite(choice)}
          onClick={() => setConfirm(true)}
        >
          {adjusting ? 'Review and replace invitation' : 'Enable Studio access'}
        </Button>
        {adjusting && (
          <Button type="button" onClick={() => adjust(false)}>
            Back to invitation
          </Button>
        )}
      </div>
      {confirm && (
        <PasswordConfirmation
          title={
            adjusting ? 'Replace Studio invitation' : 'Enable Studio access'
          }
          onClose={() => {
            setConfirm(false);
            done();
          }}
          onConfirm={async (currentPassword) => {
            const result = await studioRequest<{ status: string }>(
              'members/' + member.id + '/access',
              {
                ...accessRoleInput(choice),
                currentPassword,
                ...(adjusting && { invitationId: invitation?.id }),
              },
            ).catch((error: unknown) => {
              done();
              throw error;
            });
            adjust(false);
            notify({
              kind: 'success',
              text:
                result.status === 'linked'
                  ? 'Existing account linked.'
                  : 'The email provider accepted the invitation.',
            });
          }}
        />
      )}
    </div>
  );
}

function AccountLink({ member, done }: { member: Profile; done: () => void }) {
  const { data, error, reload } = useQuery<Account[]>('team/members');
  const [email, setEmail] = useState('');
  const [confirm, ask] = useState(false);
  const current = member.account;
  if (current?.role === 'custom')
    return (
      <p>
        {current.email} · {current.roleName ?? builtInRoleNames[current.role]} ·{' '}
        {current.status === 'active' || !current.status
          ? 'Activated'
          : current.status}
      </p>
    );
  if (current?.role === 'editor')
    return (
      <p>
        {current.email} · Team Member ·{' '}
        {current.status === 'active' || !current.status
          ? 'Activated'
          : current.status}{' '}
        ·{' '}
        <Link className="underline" to="/team">
          Manage access
        </Link>
      </p>
    );
  return (
    <div className="grid gap-2">
      {current ? (
        <p>
          {current.email} · {current.roleName ?? builtInRoleNames[current.role]}{' '}
          ·{' '}
          {current.status === 'active' || !current.status
            ? 'Activated'
            : current.status}
        </p>
      ) : error ? (
        <State error={error} reload={reload} />
      ) : (
        <Select
          aria-label="Existing account"
          value={email}
          onValueChange={setEmail}
        >
          <Option value="">Choose an existing account</Option>
          {data
            ?.filter(
              (a) => !a.memberId && a.role !== 'editor' && a.role !== 'custom',
            )
            .map((a) => (
              <Option key={a.email} value={a.email}>
                {a.email}
              </Option>
            ))}
        </Select>
      )}
      <Button
        className="btn justify-self-start"
        disabled={!current && !email}
        onClick={() => ask(true)}
      >
        {current ? 'Unlink account' : 'Link account'}
      </Button>
      <p className="text-xs text-muted">
        Verify this person’s identity before linking. A link determines whose
        work and payments the account can see. Changing it signs the account
        out. Manage roles in{' '}
        <Link to="/team" className="underline">
          Team & Access
        </Link>
        .
      </p>
      {confirm && (
        <PasswordConfirmation
          title={current ? 'Unlink account' : 'Link account'}
          onClose={() => ask(false)}
          onConfirm={async (currentPassword) => {
            await studioRequest('members/' + member.id + '/account', {
              email: current?.email || email,
              link: !current,
              currentPassword,
            });
            done();
          }}
        >
          <p>
            {current?.email || email} · {member.name}
          </p>
          <p>
            Past links remain protected against self-approval and self-payment.
          </p>
        </PasswordConfirmation>
      )}
    </div>
  );
}

export function MemberProfile() {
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
  if (!m || m.id !== id) return <State error={error} reload={reload} />;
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
          <Button className="btn primary" onClick={() => edit(true)}>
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
        onChange={setTab}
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
          <Panel title="Professional information">
            <dl className="grid gap-2">
              <dt className="text-muted">Studio Role</dt>
              <dd>{m.studioRole || 'Not provided'}</dd>
              <dt className="text-muted">Skills &amp; Specializations</dt>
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
            <Panel title="Studio account" className="lg:col-span-2">
              {m.account ? (
                <div className="stack">
                  <AccountLink member={m} done={reload} />
                  {m.account.role === 'owner' && (
                    <details>
                      <summary>Review Owner access</summary>
                      <p>
                        Owner includes studio management and editing. Another
                        manager reviews your own work.
                      </p>
                      <AccessPreview role="owner" inventory={[]} />
                    </details>
                  )}
                  {m.account.role !== 'owner' && (
                    <details>
                      <summary>Manage access role</summary>
                      <AssignAccessRole
                        currentRole={m.account.role}
                        key={m.account.accessRoleId}
                        email={m.account.email}
                        current={m.account.accessRoleId}
                        done={reload}
                      />
                    </details>
                  )}
                </div>
              ) : m.invitation ? (
                <div className="stack">
                  <p role="status" className="font-semibold">
                    {m.invitation.status === 'expired'
                      ? 'Invitation expired'
                      : m.invitation.status === 'revoked'
                        ? 'Invitation revoked'
                        : 'Invitation pending'}
                  </p>
                  <MemberInvitationControls
                    key={m.invitation.id}
                    member={m}
                    done={reload}
                  />
                </div>
              ) : (
                <details>
                  <summary className="cursor-pointer">
                    No linked account · Manage access
                  </summary>
                  <MemberInvitationControls member={m} done={reload} />
                  <AccountLink member={m} done={reload} />
                </details>
              )}
            </Panel>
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

function MemberForm({
  member: m,
  close,
  saved,
}: {
  member?: Profile;
  close: () => void;
  saved: (id: string) => void;
}) {
  const { refresh, role } = useStudio();
  const [enableAccess, setEnableAccess] = useState(false);
  const [accessChoice, setAccessChoice] =
    useState<AccessChoice>(defaultAccessChoice);
  const [memberType, setMemberType] = useState(m?.type ?? 'Freelancer');
  const [name, setName] = useState(m?.name || '');
  const [photo, setPhoto] = useState<string>();
  const { notify, session } = useAccount();
  const own = role === 'custom' && session.access?.members?.scope === 'own';
  const [professional, setProfessional] = useState({
    studioRole: m?.studioRole || '',
    roles: m?.roles || [],
    skills: m?.skills || [],
  });
  const [updating, setUpdating] = useState(false);
  const [periods, period] = useState(m?.unavailable || []);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [processing, processPhoto] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (processing || busy || updating) return;
    const f = new FormData(e.currentTarget);
    const value = (key: string) => String(f.get(key) || '').trim();
    if (enableAccess && (!value('email') || value('active') !== 'active')) {
      fail('Studio access requires an active profile with an email address.');
      return;
    }
    if (periods.some((r) => !r.from || (r.to && r.to < r.from))) {
      fail('Choose valid unavailable dates.');
      return;
    }
    setBusy(true);
    fail('');
    try {
      const result = await studioRequest<{ id: string }>(
        m ? 'members/' + m.id : 'members',
        {
          name,
          phone: value('phone'),
          email: value('email'),
          type: value('type') || m?.type || 'Freelancer',
          active:
            role === 'owner'
              ? value('active') === 'active'
              : (m?.active ?? true),
          ...professional,
          joined: own ? m?.joined || '' : value('joined'),
          notes: value('notes'),
          photo,
          revision: m?.revision || 0,
          unavailable: periods.map((r) => ({ ...r, to: r.to || r.from })),
          editorSlot: f.has('editorSlot'),
        },
        undefined,
        m ? 'PUT' : 'POST',
      );
      refresh();
      if (enableAccess) {
        try {
          const access = await studioRequest<{ status: string }>(
            'members/' + result.id + '/access',
            {
              ...accessRoleInput(accessChoice),
              currentPassword: f.get('accessPassword'),
            },
          );
          notify({
            kind: 'success',
            text:
              access.status === 'linked'
                ? 'Member added and existing account linked.'
                : 'Member added. The email provider accepted the invitation.',
          });
        } catch (cause) {
          notify({
            kind: 'error',
            text:
              'Member added. Review Studio access on their profile. ' +
              (cause instanceof Error ? cause.message : ''),
          });
        }
        saved(result.id);
        return;
      }
      notify({
        kind: 'success',
        text: m ? 'Member updated.' : 'Team member added.',
      });
      saved(result.id);
    } catch (cause) {
      fail(
        cause instanceof Error ? cause.message : 'Could not save this member.',
      );
      setBusy(false);
    }
  }
  const currentPhoto = photo ?? m?.photo;
  return (
    <Dialog
      title={m ? 'Edit team member' : 'Add Team Member'}
      size="default"
      busy={busy || updating}
      onClose={close}
    >
      <form className="grid min-w-0 gap-4" onSubmit={save}>
        {!own && (
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="hidden"
              value={photo === '' ? 'removed' : ''}
              readOnly
            />
            <Avatar large name={name} photo={currentPhoto} />
            <label className="btn relative cursor-pointer focus-within:ring-2 focus-within:ring-focus">
              {currentPhoto ? 'Change photo' : 'Add photo'}
              <input
                type="file"
                className="sr-only"
                aria-label="Profile photo"
                accept="image/jpeg,image/png,image/webp"
                disabled={processing}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  processPhoto(true);
                  fail('');
                  try {
                    setPhoto(await resize(file));
                  } catch {
                    fail('Choose a valid JPEG, PNG or WebP image under 8 MB.');
                  } finally {
                    processPhoto(false);
                  }
                }}
              />
            </label>
            {currentPhoto && (
              <Button
                type="button"
                className="text-sm text-danger"
                onClick={() => setPhoto('')}
              >
                Remove photo
              </Button>
            )}
          </div>
        )}
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
            <span className="size-4 text-accent">
              <WorkspaceIcon name="member" />
            </span>
            Basic information
          </h3>
          {!own && (
            <>
              <Field label="Full name">
                <Input
                  name="name"
                  maxLength={300}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Member type">
                <Select
                  name="type"
                  value={memberType}
                  onValueChange={setMemberType}
                >
                  {types.map((t) => (
                    <Option key={t}>{t}</Option>
                  ))}
                </Select>
              </Field>
            </>
          )}
          <Field label="Phone">
            <Input
              name="phone"
              type="tel"
              maxLength={32}
              defaultValue={m?.phone}
            />
          </Field>
          <Field label="Email address">
            <Input
              name="email"
              type="email"
              maxLength={254}
              defaultValue={m?.email}
            />
          </Field>
          {!own && (
            <Field label="Joining date">
              <DatePicker name="joined" defaultValue={m?.joined} />
            </Field>
          )}
          {role === 'owner' && (
            <Field label="Status">
              <Select
                name="active"
                defaultValue={m?.active === false ? 'inactive' : 'active'}
              >
                <Option value="active">Active</Option>
                <Option value="inactive">Inactive</Option>
              </Select>
            </Field>
          )}
        </div>
        {m && role === 'owner' && (
          <p className="text-xs text-muted">
            Existing work keeps the roster name “{m.rosterName}”. Inactive
            members keep their history and account access.
          </p>
        )}
        {!own && (
          <div className="grid min-w-0 gap-2 border-t border-line pt-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <span className="size-4 text-accent">
                <WorkspaceIcon name="studio" />
              </span>
              Professional information
            </h3>
            <MemberProfessional
              value={professional}
              change={setProfessional}
              busy={updating || busy}
              setBusy={setUpdating}
            />
          </div>
        )}
        <details className="min-w-0 border-t border-line pt-3">
          <summary className="cursor-pointer text-sm font-medium">
            Availability &amp; unavailable dates
          </summary>
          <p className="my-2 text-xs text-muted">
            Available by default. Leave the end date empty for a single day. All
            dates use IST.
          </p>
          {periods.map((r, i) => (
            <div
              key={i}
              className="mb-3 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
            >
              {(['from', 'to'] as const).map((k) => (
                <Field key={k} label={k === 'from' ? 'From' : 'Through'}>
                  <DatePicker
                    min={k === 'to' ? r.from : undefined}
                    value={r[k]}
                    onValueChange={(v) =>
                      period(
                        periods.map((p, j) => (j === i ? { ...p, [k]: v } : p)),
                      )
                    }
                  />
                </Field>
              ))}
              <Button
                type="button"
                onClick={() => period(periods.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            onClick={() =>
              period([...periods, { from: businessDay(), to: '' }])
            }
          >
            Add unavailable dates
          </Button>
        </details>
        {role === 'owner' && (
          <details className="border-t border-line pt-3">
            <summary className="mb-2 cursor-pointer text-sm font-medium">
              Private notes &amp; Editor eligibility
            </summary>
            <Field label="Owner notes">
              <Textarea
                name="notes"
                defaultValue={m?.notes}
                rows={2}
                maxLength={2000}
              />
            </Field>
            {m && !m.canEnableEditor && !m.editorSlot ? null : m?.editorSlot ? (
              <p className="mt-2 text-sm">
                Eligible for Editor assignment in Team &amp; Access.
              </p>
            ) : (
              <label className="mt-3 flex items-center gap-2 text-sm">
                <Checkbox name="editorSlot" />
                List for Editor assignment in Team &amp; Access
              </label>
            )}
            <p className="mt-1 text-xs text-muted">
              Eligibility does not create a login or grant permissions.
            </p>
          </details>
        )}
        {!m && role === 'owner' && (
          <fieldset className="grid gap-3 border-t border-line pt-3">
            <label className="flex items-center gap-2">
              <Checkbox
                checked={enableAccess}
                onChange={(event) => setEnableAccess(event.target.checked)}
              />
              Enable Studio access
            </label>
            {enableAccess && (
              <>
                <AccessRoleField
                  choice={accessChoice}
                  change={setAccessChoice}
                  memberType={memberType}
                  responsibilities={[
                    professional.studioRole,
                    ...professional.roles,
                    ...professional.skills,
                  ]}
                />
                <Field label="Your current password">
                  <Input
                    name="accessPassword"
                    type="password"
                    required
                    autoComplete="current-password"
                  />
                </Field>
                <p className="text-sm text-muted">
                  Studio will send a password setup invitation to the member’s
                  email, or link their existing account if it already has the
                  selected role.
                </p>
              </>
            )}
          </fieldset>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button
            disabled={
              busy ||
              processing ||
              updating ||
              (enableAccess && !readyToInvite(accessChoice))
            }
            className="btn primary"
          >
            {busy ? 'Saving…' : m ? 'Save changes' : 'Save member'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
