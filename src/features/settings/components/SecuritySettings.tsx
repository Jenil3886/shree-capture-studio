import { clearPrivateSession } from '../../auth/privateSession';
import { useNewPasswordPolicy } from '../../auth/passwordPolicy';
import { studioRequest, announceSessionChange } from '../../../services/http/api';
import { useState } from 'react';
import { useAccount, useLeaveAccount } from '../../auth/account';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { useStandalone } from '../../../app/pwa';

function ChangePassword() {
  const { requirements, validate } = useNewPasswordPolicy();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <details className="security-section">
      <summary className="cursor-pointer font-semibold">
        Change password
      </summary>
      <form
        className="stack mt-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          const problem = validate(
            String(data.get('password') ?? ''),
            data.get('confirmation'),
          );
          if (problem) {
            setError(problem);
            return;
          }
          setBusy(true);
          setError('');
          try {
            await studioRequest('password/change', Object.fromEntries(data));
            clearPrivateSession();
            announceSessionChange();
            window.location.replace('/studio/login');
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Could not change password.',
            );
            setBusy(false);
          }
        }}
      >
        <label>
          Current password
          <input
            className="input"
            type="password"
            name="currentPassword"
            required
            autoComplete="current-password"
          />
        </label>
        <label>
          New password
          <input
            className="input"
            type="password"
            name="password"
            required
            autoComplete="new-password"
            aria-describedby={
              requirements ? 'password-requirements' : undefined
            }
          />
        </label>
        {requirements && (
          <p id="password-requirements" className="text-sm text-muted">
            {requirements}
          </p>
        )}
        <label>
          Confirm password
          <input
            className="input"
            type="password"
            name="confirmation"
            required
            autoComplete="new-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>
          Change password and sign out
        </button>
      </form>
    </details>
  );
}

export function Security() {
  const { session, signOutAll, pending } = useAccount();
  const leaveAccount = useLeaveAccount(pending);
  const standalone = useStandalone();
  // Use only the browser's low-entropy hints. No UA parsing or inferred hardware.
  const hints = (
    navigator as Navigator & {
      userAgentData?: { platform?: string; brands?: { brand: string }[] };
    }
  ).userAgentData;
  const browser = hints?.brands?.find(({ brand }) =>
    ['Google Chrome', 'Microsoft Edge', 'Opera', 'Brave'].includes(brand),
  )?.brand;
  const platform = hints?.platform;
  const expires = new Date(session.expiresAt);
  return (
    <>
      <section className="security-section">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3>
            <WorkspaceIcon name="session" />
            Current Session
          </h3>
          <span className="inline-flex items-center gap-1.5 text-sm text-success">
            <WorkspaceIcon name="success" className="size-4" />
            Session verified
          </span>
        </header>
        <dl className="security-details">
          <div>
            <dt>Current device</dt>
            <dd>
              {platform && platform !== 'Unknown' ? platform : 'This device'}
            </dd>
          </div>
          <div>
            <dt>{standalone ? 'Application' : 'Browser'}</dt>
            <dd>
              {standalone ? 'Studio · Installed app' : browser || 'Web browser'}
            </dd>
          </div>
          {Number.isFinite(expires.getTime()) && (
            <div>
              <dt>Session expires</dt>
              <dd>
                <time dateTime={session.expiresAt}>
                  {expires.toLocaleString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZoneName: 'short',
                  })}
                </time>
              </dd>
            </div>
          )}
        </dl>
      </section>
      <ChangePassword />
      <section className="security-section security-revoke">
        <div>
          <h3>
            <WorkspaceIcon name="logout" />
            Sign Out All Devices
          </h3>
          <p className="mt-1.5 text-sm text-muted">
            End all your Studio sessions, including this one. You’ll need to
            sign in again on each device.
          </p>
        </div>
        <button
          className="btn security-danger"
          type="button"
          onClick={() => {
            leaveAccount(signOutAll);
          }}
        >
          Sign out all devices
        </button>
      </section>
    </>
  );
}
