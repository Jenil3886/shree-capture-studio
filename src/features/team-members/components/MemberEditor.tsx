import { MemberRoles, ReviewRoles, selection, existing, valid, plan, blank, accessRoleInput, type Choice } from '../../iam/components/MemberRoles';
import { useAccessDirectory, type AccessDirectory } from '../../iam/accessRoles';
import MemberProfessional from '../pages/MemberProfessional';
import { useAccount } from '../../auth/account';
import { resize } from '../../auth/profilePhoto';
import { businessDay } from '../../../utils/businessDay';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router-dom';
import { studioRequest, StudioRequestError } from '../../../services/http/api';
import { useStudio } from '../../../store/store';
import { Button, Input, Textarea, Checkbox } from '../../../components/ui/controls/Fields';
import { Select, Option, DatePicker } from '../../../components/ui/controls';
import { Dialog, DialogActions, Field } from '../../../components/ui/ui';
import PasswordConfirmation from '../../../components/forms/PasswordConfirmation';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { type Profile, type MemberInvitation, type LeaveGuard, types } from '../teamMemberModel';
import { AccountLink } from './AccountLink';
import { InlineApproval } from './MemberResponsibilities';
import { Avatar } from './memberPresentation';

export function Choices({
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

export function MemberEditor({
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
