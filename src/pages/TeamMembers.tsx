import {
  MemberRoles,
  ReviewRoles,
  selection,
  existing,
  valid,
  plan,
  blank,
  accessRoleInput,
  type Choice,
  type Plan,
} from '../components/MemberRoles';
import { useAccessDirectory, type AccessDirectory } from '../data/accessRoles';
import { PageTitle } from '../components/ContextIcon';
import { FilterBar, choice, updateQuery } from '../components/FilterBar';
import MemberProfessional from './MemberProfessional';
import { useAccount } from '../data/account';
import { resize } from '../data/profilePhoto';
import TeamPayments from './TeamPayments';
import { useQuery, professions, businessDay } from '../data/directory';
import {
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Link,
  useLocation,
  useBeforeUnload,
  useBlocker,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { studioRequest, StudioRequestError } from '../data/api';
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
  accessRoleId?: string;
  id: string;
  email: string;
  role: string;
  roleName?: string;
  status: string;
  delivery?: string;
  expiresAt: string;
};
type Profile = Person & {
  responsibilities?: Plan;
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

type LeaveGuard = RefObject<((leave: () => void) => void) | null>;
function MemberAccess({
  guardRef,
  member: m,
  done,
}: {
  member: Profile;
  guardRef: LeaveGuard;
  done: () => void;
}) {
  const directory = useAccessDirectory(true);
  const location = useLocation();
  const [editing, edit] = useState(
    () => !!location.state?.manageAccess && m.account?.role !== 'owner',
  );
  const trigger = useRef<HTMLButtonElement>(null);
  function closeEditor() {
    edit(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  const a = m.account;
  const invite = m.invitation;
  const pending = invite?.status !== 'revoked' ? invite : undefined;
  const d = directory.data;
  const close = () => {
    edit(false);
    directory.reload();
    done();
  };
  return (
    <Panel title="Studio access" className="lg:col-span-2">
      <div className="grid gap-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <strong>
              {a
                ? a.status === 'active' || !a.status
                  ? 'Activated'
                  : a.status
                : pending
                  ? 'Awaiting activation'
                  : 'Profile only'}
            </strong>
            {(a?.email ?? invite?.email) !== m.email && (
              <span className="break-all">{a?.email ?? invite?.email}</span>
            )}
            <span className="text-muted">
              {invite
                ? 'Invitation ' + invite.status
                : a
                  ? 'No pending invitation'
                  : 'No invitation'}
            </span>
          </div>
          {a?.role !== 'owner' && !editing && (
            <button
              className="btn"
              ref={trigger}
              type="button"
              disabled={!d}
              onClick={() => edit(true)}
            >
              Manage Roles &amp; Access
            </button>
          )}
        </div>
        {directory.error && (
          <p role="alert">
            {directory.error} <Button onClick={directory.reload}>Retry</Button>
          </p>
        )}
        {d &&
          (!editing ? (
            <>
              <MemberRoles
                directory={d}
                choice={existing(d, a ?? pending, m.responsibilities)}
                readOnly
                change={() => {}}
                preview={!!(a || pending)}
              />
              {!a && !pending && (
                <p className="text-muted">
                  Effective Permissions · No Studio access
                </p>
              )}
            </>
          ) : (
            <MemberEditor
              member={m}
              directory={d}
              invitation={pending}
              done={close}
              onClose={closeEditor}
              guardRef={guardRef}
            />
          ))}
        {!editing && pending && (
          <Delivery member={m} invitation={pending} done={done} />
        )}
        {a?.role === 'owner' && (
          <details>
            <summary>Account linking</summary>
            <AccountLink member={m} done={close} />
          </details>
        )}
      </div>
    </Panel>
  );
}
function Delivery({
  member,
  invitation,
  done,
}: {
  member: Profile;
  invitation: MemberInvitation;
  done: () => void;
}) {
  const { notify } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const delivery =
    invitation.delivery === 'sent'
      ? 'Accepted by the email provider'
      : invitation.delivery === 'failed'
        ? 'Delivery failed'
        : 'Provider acceptance pending';
  return (
    <div className="grid gap-2 text-sm">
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
      <Link className="underline" to="/team">
        Manage invitation
      </Link>
    </div>
  );
}
function InlineApproval({
  title,
  children,
  onBack,
  onConfirm,
  busy,
  setBusy,
}: {
  title: string;
  children: ReactNode;
  onBack: () => void;
  onConfirm: (password: string) => Promise<void>;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [error, fail] = useState('');
  const ref = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get('password') ?? '');
    form.reset();
    setBusy(true);
    fail('');
    try {
      await onConfirm(password);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Unable to confirm this change.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      aria-label={title}
      className="iam-approval"
      tabIndex={-1}
      ref={ref}
      onSubmit={submit}
    >
      <h3 className="font-semibold">{title}</h3>
      {children}
      <Field label="Current password" error={error || undefined}>
        <Input
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={256}
          required
          disabled={busy}
        />
      </Field>
      <div className="iam-save">
        <Button type="button" disabled={busy} onClick={onBack}>
          Back to editing
        </Button>
        <Button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Confirm'}
        </Button>
      </div>
    </form>
  );
}

function MemberEditor({
  member,
  directory,
  invitation,
  done,
  onClose,
  guardRef,
}: {
  member: Profile;
  directory: AccessDirectory;
  invitation?: MemberInvitation;
  done: () => void;
  onClose: () => void;
  guardRef: LeaveGuard;
}) {
  const account = member.account;
  const { notify, settingsLeaveRef } = useAccount();
  const [initial] = useState(() =>
    existing(directory, account ?? invitation, member.responsibilities),
  );
  const [choice, choose] = useState(initial);
  const dirty = JSON.stringify(initial) !== JSON.stringify(choice);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [leave, setLeave] = useState<() => void>();
  const ref = useRef<HTMLElement>(null);
  const pending = dirty || busy || review;
  const blocker = useBlocker(pending);
  const discarding = !!leave || blocker.state === 'blocked';
  useBeforeUnload((e) => {
    if (pending) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  useLayoutEffect(() => {
    function protect(action: () => void) {
      if (busy) return;
      if (pending)
        setLeave(() => () => {
          onClose();
          action();
        });
      else {
        onClose();
        action();
      }
    }
    guardRef.current = protect;
    if (pending) settingsLeaveRef.current = protect;
    return () => {
      guardRef.current = null;
      if (settingsLeaveRef.current === protect) settingsLeaveRef.current = null;
    };
  }, [pending, busy, guardRef, settingsLeaveRef, onClose]);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest' });
  }, []);
  useLayoutEffect(() => {
    if (discarding)
      ref.current
        ?.querySelector<HTMLButtonElement>('.iam-discard button')
        ?.focus();
  }, [discarding]);
  const eligible =
    !!account ||
    (member.active &&
      !!member.email &&
      (!invitation ||
        invitation.email.toLowerCase() === member.email.trim().toLowerCase()));
  const canPlan =
    !account &&
    !invitation &&
    !choice.legacy &&
    !choice.draft &&
    !Object.keys(choice.overrides).length;
  async function savePlan() {
    setBusy(true);
    fail('');
    try {
      await studioRequest(
        'members/' + member.id + '/responsibilities',
        { revision: member.revision, responsibilities: plan(choice) },
        undefined,
        'PUT',
      );
      done();
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Unable to save roles.');
    } finally {
      setBusy(false);
    }
  }
  async function confirm(currentPassword: string) {
    if (account) {
      await studioRequest(
        'team/access-roles/assign/' + encodeURIComponent(account.email),
        { currentPassword, ...selection(choice, directory, true) },
      );
      notify({
        kind: 'success',
        text: 'Access updated. The account has been signed out.',
      });
    } else {
      const result = await studioRequest<{ status: string }>(
        'members/' + member.id + '/access',
        {
          ...accessRoleInput(choice, directory),
          currentPassword,
          ...(invitation && { invitationId: invitation.id }),
        },
      ).catch((error: unknown) => {
        if (error instanceof StudioRequestError && error.status === 503) done();
        throw error;
      });
      notify({
        kind: 'success',
        text:
          result.status === 'linked'
            ? 'Existing account linked.'
            : 'The email provider accepted the invitation.',
      });
    }
    done();
  }
  return (
    <section
      className="iam-editor"
      ref={ref}
      tabIndex={-1}
      aria-label="Manage Roles & Access"
    >
      <div className="iam-identity">
        <WorkspaceIcon name="shield" className="size-4 shrink-0" />
        <strong>{member.name}</strong>
        <span className="text-muted">{account?.email || member.email}</span>
      </div>
      <div hidden={review} inert={discarding || busy}>
        <MemberRoles
          directory={directory}
          choice={choice}
          change={choose}
          preview={eligible}
          accountRole={account?.role}
        />
        {!eligible && (
          <p>Access requires an active profile with a matching email.</p>
        )}
        {!invitation &&
          !dirty &&
          account?.role !== 'editor' &&
          account?.role !== 'custom' && (
            <details className="my-3">
              <summary className="cursor-pointer">Account linking</summary>
              <AccountLink member={member} done={done} />
            </details>
          )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </div>
      {review && !discarding && (
        <InlineApproval
          title="Review changes"
          busy={busy}
          setBusy={setBusy}
          onBack={() => setReview(false)}
          onConfirm={confirm}
        >
          <ReviewRoles
            directory={directory}
            previous={account || invitation ? initial : blank}
            next={choice}
          />
          <p className="text-muted">
            {account
              ? 'Confirming signs this account out of Studio.'
              : invitation
                ? 'The previous invitation link will stop working.'
                : 'Studio will send an invitation or link a matching account.'}
          </p>
        </InlineApproval>
      )}
      {discarding ? (
        <div className="iam-save iam-discard" role="alert">
          <strong>Discard unsaved changes?</strong>
          <Button
            type="button"
            onClick={() => {
              setLeave(undefined);
              blocker.reset?.();
            }}
          >
            Keep editing
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={() => {
              if (blocker.state === 'blocked') blocker.proceed();
              else leave?.();
            }}
          >
            Discard
          </Button>
        </div>
      ) : (
        !review && (
          <div className="iam-save">
            <Button
              type="button"
              disabled={busy}
              onClick={() => (dirty ? setLeave(() => onClose) : onClose())}
            >
              Cancel
            </Button>
            {canPlan && (
              <Button
                disabled={
                  busy ||
                  !dirty ||
                  (!!choice.baseId && !valid(directory, choice))
                }
                type="button"
                onClick={savePlan}
              >
                Save without access
              </Button>
            )}
            {eligible && (
              <Button
                type="button"
                className="btn primary"
                disabled={
                  busy || !valid(directory, choice) || (!!account && !dirty)
                }
                onClick={() => setReview(true)}
              >
                Review Changes
              </Button>
            )}
          </div>
        )
      )}
    </section>
  );
}

function AccountLink({ member, done }: { member: Profile; done: () => void }) {
  const { data, error, reload } = useQuery<Account[]>('team/members');
  const [email, setEmail] = useState('');
  const [confirm, ask] = useState(false);
  const [busy, setBusy] = useState(false);
  const current = member.account;
  return (
    <div className="grid gap-2">
      {current ? null : error ? (
        <State error={error} reload={reload} />
      ) : (
        <Select
          aria-label="Existing account"
          disabled={confirm}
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
        disabled={confirm || (!current && !email)}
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
        <InlineApproval
          busy={busy}
          setBusy={setBusy}
          title={current ? 'Unlink account' : 'Link account'}
          onBack={() => ask(false)}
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
        </InlineApproval>
      )}
    </div>
  );
}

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

export function MemberForm({
  invite = false,
  standalone,
  member: m,
  close,
  saved,
}: {
  invite?: boolean;
  standalone?: () => void;
  member?: Profile;
  close: () => void;
  saved: (id: string) => void;
}) {
  const { refresh, role } = useStudio();
  const [enableAccess, setEnableAccess] = useState(invite);
  const [accessChoice, setAccessChoice] = useState<Choice>(blank);
  const directory = useAccessDirectory(!m && role === 'owner');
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
  const [review, setReview] = useState<FormData>();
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
    if (enableAccess) {
      setReview(f);
      return;
    }
    await persist(f);
  }
  async function persist(f: FormData, currentPassword?: string) {
    const value = (key: string) => String(f.get(key) || '').trim();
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
          ...(!m &&
            role === 'owner' &&
            !enableAccess &&
            (accessChoice.templates.length || accessChoice.baseId) && {
              responsibilities: plan(accessChoice),
            }),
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
              ...accessRoleInput(accessChoice, directory.data!),
              currentPassword,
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
      title={
        m ? 'Edit team member' : invite ? 'Invite User' : 'Add Team Member'
      }
      size="default"
      busy={busy || updating}
      onClose={close}
    >
      <form className="grid min-w-0 gap-4" onSubmit={save}>
        {standalone &&
          !name &&
          !accessChoice.templates.length &&
          !accessChoice.baseId && (
            <Button type="button" onClick={standalone}>
              Invite without a profile
            </Button>
          )}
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
                onChange={(event) => {
                  setEnableAccess(event.target.checked);
                  if (!event.target.checked)
                    setAccessChoice({
                      ...blank,
                      templates: accessChoice.templates,
                      baseId: accessChoice.baseId,
                      revision: accessChoice.revision,
                    });
                }}
              />
              Enable Studio access
            </label>
            {directory.data && (
              <MemberRoles
                directory={directory.data}
                choice={accessChoice}
                change={setAccessChoice}
                preview={enableAccess}
              />
            )}
            {directory.error && (
              <p role="alert">
                {directory.error}{' '}
                <Button type="button" onClick={directory.reload}>
                  Retry
                </Button>
              </p>
            )}
            <input
              type="hidden"
              readOnly
              value={JSON.stringify(accessChoice)}
            />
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
              (enableAccess && !valid(directory.data, accessChoice))
            }
            className="btn primary"
          >
            {busy
              ? 'Saving…'
              : m
                ? 'Save changes'
                : enableAccess
                  ? 'Review & Save'
                  : 'Save member'}
          </Button>
        </DialogActions>
      </form>
      {review && directory.data && (
        <PasswordConfirmation
          title="Enable Studio access"
          onClose={() => setReview(undefined)}
          onConfirm={(password) => persist(review, password)}
        >
          <p>
            {name} · {String(review.get('email'))}
          </p>
          <ReviewRoles directory={directory.data} next={accessChoice} />
          <p className="text-sm text-muted">
            Sends an invitation or links a matching account.
          </p>
        </PasswordConfirmation>
      )}
    </Dialog>
  );
}
