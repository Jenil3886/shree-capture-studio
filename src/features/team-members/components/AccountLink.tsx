import { useQuery } from '../../../hooks/useQuery';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { studioRequest } from '../../../services/http/api';
import { Button } from '../../../components/ui/controls/Fields';
import { Select, Option } from '../../../components/ui/controls';
import { type Profile, type Account } from '../teamMemberModel';
import { InlineApproval } from './MemberResponsibilities';
import { State } from './memberPresentation';

export function AccountLink({
  member,
  done,
}: {
  member: Profile;
  done: () => void;
}) {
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
