import { useAccount } from '../../auth/account';
import {
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { studioRequest } from '../../../services/http/api';
import { Button, Input } from '../../../components/ui/controls/Fields';
import { Field } from '../../../components/ui/ui';
import { type Profile, type MemberInvitation } from '../teamMemberModel';

export function Delivery({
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

export function InlineApproval({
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
