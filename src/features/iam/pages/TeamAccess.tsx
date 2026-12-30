import { LoadingRows } from '../../../components/ui/loading/LoadingSkeleton';
import { Select, Option, Combobox } from '../../../components/ui/controls';
import { useState, type FormEvent } from 'react';
import { studioRequest } from '../../../services/http/api';
import { useAccount } from '../../auth/account';
import { useQuery } from '../../../hooks/useQuery';
import { builtInRoleNames, useAccessDirectory } from '../accessRoles';
import { MemberForm } from '../../team-members/components/MemberEditor';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  SearchBox,
  updateQuery,
} from '../../../components/navigation/FilterBar';
import PasswordConfirmation from '../../../components/forms/PasswordConfirmation';
import {
  Dialog,
  DialogActions,
  Field,
  Heading,
} from '../../../components/ui/ui';
import { DropdownMenu } from '../../../components/ui/controls/Popup';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { StatusBadge } from '../../../components/ui/ui';
import { Button, Input } from '../../../components/ui/controls/Fields';
import AccessRoleManager from './AccessRoleManager';
import './teamAccess.css';

const roles = {
  owner: 'Owner',
  manager: 'Admin',
  editor: 'Team Member',
  'portfolio-editor': 'Portfolio Editor',
  custom: builtInRoleNames.custom,
};
type Row = {
  email: string;
  name?: string;
  role: keyof typeof roles;
  status: string;
  memberId?: string;
  accessRoleId?: string;
  inviteAdmins?: boolean;
  lastLogin?: string;
  _id?: string;
  delivery?: string;
  expiresAt?: string;
};
type ActiveSession = {
  id: string;
  email: string;
  role?: keyof typeof roles;
  expiresAt: string;
  createdAt?: string;
  current: boolean;
};
const failure = (e: unknown) =>
  e instanceof Error ? e.message : 'Please try again.';
export default function TeamAccess() {
  const { session, notify } = useAccount();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '',
    role = params.get('role') || '',
    status = params.get('status') || '',
    page = Number(params.get('page') || 1);
  const update = (patch: Record<string, string>) =>
    setParams(updateQuery(params, patch), { replace: !patch.page });
  const navigate = useNavigate();
  const [onboard, setOnboard] = useState(false);
  const [invite, setInvite] = useState(false);
  const [edit, setEdit] = useState<Row>();

  const [section, setSection] = useState<
    'users' | 'invitations' | 'roles' | 'permissions' | 'sessions'
  >('users');
  const [confirmation, setConfirmation] = useState<{
    title: string;
    run: (password: string) => Promise<unknown>;
  }>();
  const roster = useQuery<{ id: string; name: string }[]>(
    edit?.role === 'editor' ? 'team/roster' : '',
  );
  const rosterPending =
    edit?.role === 'editor' && (roster.loading || !!roster.error);
  const accountsSection = section === 'users' || section === 'invitations';
  const filters = new URLSearchParams({
    page: String(page),
    q: search,
    role,
    status,
  });
  if (section === 'invitations') filters.set('section', 'invitations');
  const directory = useQuery<{
    items: Row[];
    total: number;
    inviteAdmins: boolean;
  }>(accountsSection ? 'team/directory?' + filters : '');
  const sessions = useQuery<ActiveSession[]>(
    session.role === 'owner' && section === 'sessions' ? 'team/sessions' : '',
  );
  const rows = directory.data?.items ?? [];
  const total = directory.data?.total ?? 0;
  const admin = directory.data?.inviteAdmins ?? false;
  const customRoles = useAccessDirectory(
    session.role === 'owner' &&
      accountsSection &&
      rows.some((row) => row.accessRoleId),
  );
  const roleNames = new Map(
    customRoles.data?.roles.map((item) => [item._id, item.name]),
  );
  async function perform(run: () => Promise<unknown>, success: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await run();
      setInvite(false);
      setEdit(undefined);
      notify({ kind: 'success', text: success });
      directory.reload();
    } finally {
      setBusy(false);
    }
  }
  function confirm(title: string, run: (password: string) => Promise<unknown>) {
    setConfirmation({
      title,
      run: (password) => perform(() => run(password), 'Access updated.'),
    });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (rosterPending) return;
    if (edit) {
      confirm('Save permissions for ' + edit.email + '?', (currentPassword) =>
        studioRequest(
          'team/members/' + encodeURIComponent(edit.email) + '/role',
          {
            currentPassword,
            role: edit.role,
            inviteAdmins: edit.role === 'manager' && form.has('delegate'),
            memberId:
              edit.role === 'editor' ? form.get('member') || null : undefined,
          },
          undefined,
          'PATCH',
        ),
      );
      return;
    }
    void perform(
      () =>
        studioRequest('team/invitations', {
          email: form.get('email'),
          role: form.get('role'),
        }),
      'Invitation emailed.',
    ).catch((e) => {
      setError(failure(e));
    });
  }
  return (
    <div className="stack">
      <Heading
        title="Team & Access"
        actions={
          accountsSection && (
            <Button
              className="btn primary"
              onClick={() => {
                if (session.role === 'owner') setOnboard(true);
                else setInvite(true);
                setError('');
              }}
            >
              <WorkspaceIcon name="plus" className="size-4" />
              Invite User
            </Button>
          )
        }
      />
      {session.role === 'owner' && (
        <nav aria-label="Team access sections" className="flex flex-wrap gap-2">
          {(
            [
              ['users', 'Users'],
              ['invitations', 'Invitations'],
              ['roles', 'Roles'],
              ['permissions', 'Permissions'],
              ['sessions', 'Active sessions'],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              aria-pressed={section === key}
              className={section === key ? 'btn primary' : 'btn'}
              onClick={() => {
                setSection(key);
                if (key !== section) update({ page: '1', status: '' });
              }}
            >
              {label}
            </Button>
          ))}
        </nav>
      )}
      {session.role === 'owner' &&
        (section === 'roles' || section === 'permissions') && (
          <AccessRoleManager
            key={section}
            kind={section === 'roles' ? 'role' : 'preset'}
          />
        )}
      {session.role === 'owner' && section === 'sessions' && (
        <section className="panel stack">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-semibold">Active sessions</h2>
            <Link className="underline" to="/activity-log">
              View login activity
            </Link>
          </div>
          <div className="grid gap-2">
            {sessions.loading && <p role="status">Loading sessions…</p>}
            {!sessions.loading && sessions.error && (
              <p role="alert" className="text-danger">
                {sessions.error}{' '}
                <Button onClick={sessions.reload}>Retry</Button>
              </p>
            )}
            {!sessions.loading && sessions.data?.length === 0 && (
              <p>No active sessions.</p>
            )}
            {!sessions.loading &&
              sessions.data?.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2"
                >
                  <div className="min-w-0 break-words">
                    <p>
                      {item.email} {item.role && '· ' + roles[item.role]}
                    </p>
                    <p className="text-sm text-muted">
                      Expires {new Date(item.expiresAt).toLocaleString()}
                    </p>
                  </div>
                  {item.current ? (
                    <span>Current session</span>
                  ) : (
                    <Button
                      type="button"
                      className="text-danger"
                      onClick={() =>
                        confirm(
                          'Revoke session for ' + item.email + '?',
                          async (currentPassword) => {
                            await studioRequest('team/sessions/revoke', {
                              sessionId: item.id,
                              currentPassword,
                            });
                            sessions.reload();
                          },
                        )
                      }
                    >
                      Revoke session
                    </Button>
                  )}
                </div>
              ))}
          </div>
        </section>
      )}
      {(section === 'users' || section === 'invitations') && (
        <section className="panel iam">
          <div className="iam-tools">
            <SearchBox
              label="Search users"
              placeholder="Search name or email"
              value={search}
              onChange={(q) => update({ q })}
              maxLength={200}
            />
            <Select
              aria-label="Filter by role"
              value={role}
              onValueChange={(value) => update({ role: value })}
            >
              <Option value="">All roles</Option>
              {Object.entries(roles).map(([k, v]) => (
                <Option key={k} value={k}>
                  {v}
                </Option>
              ))}
            </Select>
            <Select
              aria-label="Filter by status"
              value={status}
              onValueChange={(value) => update({ status: value })}
            >
              <Option value="">All statuses</Option>
              {['active', 'invited', 'expired', 'suspended', 'deactivated'].map(
                (k) => (
                  <Option key={k} value={k}>
                    {k[0].toUpperCase() + k.slice(1)}
                  </Option>
                ),
              )}
            </Select>
          </div>
          {error && !invite && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          {directory.loading ? (
            <LoadingRows
              label="Loading accounts…"
              columns={['2fr', '1fr', '1fr', '1fr']}
              pagination
            />
          ) : directory.error ? (
            <p role="alert" className="text-danger">
              {directory.error}{' '}
              <Button onClick={directory.reload}>Retry</Button>
            </p>
          ) : !rows.length ? (
            <p>No matching accounts or invitations.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  {[
                    'Name & email',
                    'Role',
                    'Status',
                    'Last login',
                    'Actions',
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => {
                  const base = 'team/members/' + encodeURIComponent(m.email);
                  const active = m.status === 'active';
                  const own = m.email === session.email;
                  const statusAction = (status: string) =>
                    confirm(
                      (status === 'active'
                        ? 'Reactivate'
                        : status === 'suspended'
                          ? 'Suspend'
                          : 'Deactivate') +
                        ' ' +
                        m.email +
                        '?',
                      (currentPassword) =>
                        studioRequest(
                          base + '/status',
                          { status, currentPassword },
                          undefined,
                          'PATCH',
                        ),
                    );
                  return (
                    <tr key={m.email}>
                      <td>
                        <strong>{m.name || m.email.split('@')[0]}</strong>
                        <span className="block text-muted">{m.email}</span>
                      </td>
                      <td>
                        {(m.accessRoleId && roleNames.get(m.accessRoleId)) ||
                          roles[m.role]}
                        {(m.role === 'owner' || m.role === 'manager') && (
                          <small className="block text-muted">
                            {m.memberId
                              ? 'Linked team member'
                              : 'Unlinked · verify identity in Team Members'}
                          </small>
                        )}
                      </td>
                      <td>
                        <StatusBadge>
                          {m.status[0].toUpperCase() + m.status.slice(1)}
                        </StatusBadge>
                        {m.delivery === 'failed' && (
                          <span className="block text-danger">
                            Delivery failed
                          </span>
                        )}
                        {m.delivery === 'sent' && (
                          <span className="block text-muted">
                            Accepted by the email provider
                          </span>
                        )}
                        {m.delivery === 'sending' && (
                          <span className="block text-muted">
                            Provider acceptance pending
                          </span>
                        )}
                        {m.expiresAt && (
                          <span className="block text-muted">
                            Expires {new Date(m.expiresAt).toLocaleString()}
                          </span>
                        )}
                      </td>
                      <td className="text-muted">
                        <span className="iam-mobile">Last login </span>
                        {m.lastLogin
                          ? new Date(m.lastLogin).toLocaleString()
                          : '—'}
                      </td>
                      <td>
                        {own ? (
                          <span className="text-muted">You</span>
                        ) : (
                          <DropdownMenu
                            align="end"
                            disabled={busy}
                            aria-label={'Actions for ' + m.email}
                            trigger={
                              <WorkspaceIcon name="more" className="size-5" />
                            }
                          >
                            {(close) => {
                              const option = (
                                text: string,
                                run: () => void,
                              ) => (
                                <Button
                                  className="profile-action"
                                  onClick={() => {
                                    close();
                                    run();
                                  }}
                                >
                                  {text}
                                </Button>
                              );
                              const invitation = (action: string) =>
                                void perform(
                                  () =>
                                    studioRequest(
                                      'team/invitations/' +
                                        m._id +
                                        '/' +
                                        action,
                                      {},
                                    ),
                                  action === 'resend'
                                    ? 'Invitation emailed.'
                                    : 'Invitation cancelled.',
                                ).catch((e) => setError(failure(e)));
                              return (
                                <div className="grid gap-1">
                                  {m._id ? (
                                    <>
                                      {option('Resend Invitation', () =>
                                        invitation('resend'),
                                      )}
                                      {m.status === 'invited' &&
                                        option('Cancel Invitation', () =>
                                          confirm(
                                            'Cancel invitation for ' +
                                              m.email +
                                              '?',
                                            (currentPassword) =>
                                              studioRequest(
                                                'team/invitations/' +
                                                  m._id +
                                                  '/revoke',
                                                { currentPassword },
                                              ),
                                          ),
                                        )}
                                    </>
                                  ) : active ? (
                                    <>
                                      {m.role !== 'owner' &&
                                        m.role !== 'custom' &&
                                        option(
                                          m.memberId && session.role === 'owner'
                                            ? 'Legacy account settings'
                                            : 'Edit Permissions',
                                          () => setEdit(m),
                                        )}
                                      {session.role === 'owner' &&
                                        m.role !== 'owner' &&
                                        m.memberId &&
                                        option('Manage Roles & Access', () =>
                                          navigate(
                                            '/team-members/' +
                                              encodeURIComponent(m.memberId!),
                                            { state: { manageAccess: true } },
                                          ),
                                        )}
                                      {option(
                                        'Send Password Reset Link',
                                        () =>
                                          void perform(
                                            () =>
                                              studioRequest(
                                                'access/reset/request',
                                                { email: m.email },
                                              ),
                                            'Reset requested.',
                                          ).catch((e) => setError(failure(e))),
                                      )}
                                      {option('Revoke Sessions', () =>
                                        confirm(
                                          'Sign out ' +
                                            m.email +
                                            ' on all devices?',
                                          (currentPassword) =>
                                            studioRequest(base + '/revoke', {
                                              currentPassword,
                                            }),
                                        ),
                                      )}
                                      {option('Suspend Account', () =>
                                        statusAction('suspended'),
                                      )}
                                      {m.role === 'manager' &&
                                        option('Transfer Ownership', () =>
                                          confirm(
                                            'Make ' +
                                              m.email +
                                              ' Owner and change your role to Admin? Both accounts will sign out.',
                                            async (currentPassword) => {
                                              await studioRequest(
                                                'team/transfer',
                                                {
                                                  email: m.email,
                                                  currentPassword,
                                                },
                                              );
                                              window.location.assign(
                                                '/studio/login',
                                              );
                                            },
                                          ),
                                        )}
                                    </>
                                  ) : (
                                    <>
                                      {option('Reactivate Account', () =>
                                        statusAction('active'),
                                      )}
                                      {m.status === 'suspended' &&
                                        option('Deactivate Account', () =>
                                          statusAction('deactivated'),
                                        )}
                                    </>
                                  )}
                                </div>
                              );
                            }}
                          </DropdownMenu>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}
      {onboard && (
        <MemberForm
          invite
          close={() => setOnboard(false)}
          saved={(id) => navigate('/team-members/' + id)}
          standalone={() => {
            setOnboard(false);
            setInvite(true);
          }}
        />
      )}
      {(section === 'users' || section === 'invitations') &&
        (total > 25 || page > 1) && (
          <div className="actions">
            <Button
              disabled={page <= 1}
              onClick={() => update({ page: String(page - 1) })}
            >
              Previous
            </Button>
            {page} / {Math.max(1, Math.ceil(total / 25))}
            <Button
              disabled={page * 25 >= total}
              onClick={() => update({ page: String(page + 1) })}
            >
              Next
            </Button>
          </div>
        )}
      {(invite || edit) && (
        <Dialog
          title={invite ? 'Invite User' : 'Edit Permissions'}
          subtitle={edit?.email}
          busy={busy}
          onClose={() => {
            setEdit(undefined);
            if (invite && error) directory.reload();
            setInvite(false);
            setError('');
          }}
        >
          <form className="stack" onSubmit={submit}>
            {invite && (
              <Field label="Email address">
                <Input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="off"
                />
              </Field>
            )}
            <Field label="Role">
              <Select
                name="role"
                defaultValue={edit?.role ?? 'editor'}
                onValueChange={(value) => {
                  if (edit) setEdit({ ...edit, role: value as Row['role'] });
                }}
              >
                <Option value="editor">Team Member</Option>
                {admin && <Option value="manager">Admin</Option>}
                {edit && (
                  <Option value="portfolio-editor">Portfolio Editor</Option>
                )}
              </Select>
            </Field>
            {edit?.role === 'manager' && (
              <label>
                <input
                  type="checkbox"
                  name="delegate"
                  defaultChecked={edit.inviteAdmins}
                />{' '}
                Allow this Admin to invite other Admins
              </label>
            )}
            {edit?.role === 'editor' && roster.error && (
              <Button type="button" onClick={roster.reload}>
                Retry loading team
              </Button>
            )}
            {edit?.role === 'editor' && (
              <Field label="Assigned team record">
                <Combobox
                  key={String(roster.loading)}
                  name="member"
                  disabled={rosterPending}
                  defaultValue={edit.memberId}
                >
                  <Option value="">No assignment</Option>
                  {edit.memberId &&
                    !roster.data?.some((m) => m.id === edit.memberId) && (
                      <Option value={edit.memberId}>Current assignment</Option>
                    )}
                  {(roster.data ?? []).map((m) => (
                    <Option key={m.id} value={m.id}>
                      {m.name}
                    </Option>
                  ))}
                </Combobox>
              </Field>
            )}
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
            <DialogActions>
              <Button
                className="btn primary"
                type="submit"
                disabled={busy || rosterPending}
              >
                {busy
                  ? 'Saving…'
                  : invite
                    ? 'Send Invitation'
                    : 'Save Permissions'}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {confirmation && (
        <PasswordConfirmation
          title={confirmation.title}
          onClose={() => setConfirmation(undefined)}
          onConfirm={confirmation.run}
        />
      )}
    </div>
  );
}
