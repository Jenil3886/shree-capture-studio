import { MemberRoles, existing } from '../../iam/components/MemberRoles';
import { useAccessDirectory } from '../../iam/accessRoles';
import { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '../../../components/ui/controls/Fields';
import { Panel } from '../../../components/ui/ui';
import { type Profile, type LeaveGuard } from '../teamMemberModel';
import { MemberEditor } from './MemberEditor';
import { Delivery } from './MemberResponsibilities';
import { AccountLink } from './AccountLink';

export function MemberAccess({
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

export { AccountLink } from './AccountLink';
