import { useAccount } from '../../auth/account';
import { Avatar } from '../../../app/layouts/ProfileMenu';

export function AssignmentMember({
  item,
}: {
  item: { memberId?: string; memberName?: string };
}) {
  const { session } = useAccount();
  if (!session.memberId || session.memberId !== item.memberId)
    return <>{item.memberName || 'Unassigned'}</>;
  return (
    <span className="inline-flex max-w-full items-center gap-2 align-middle">
      <Avatar small />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {session.name || item.memberName}
        {session.name &&
          item.memberName &&
          session.name !== item.memberName && (
            <small className="block font-normal text-muted">
              Roster · {item.memberName}
            </small>
          )}
      </span>
    </span>
  );
}
