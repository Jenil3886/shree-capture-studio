import { useAccount } from '../../auth/account';
import { hasNativeAccess } from '../../iam/accessRoles';
import type { ComponentProps } from 'react';
import Ledger, { TeamDocument as Paper } from './TeamLedger';
import { useStudio } from '../../../store/store';

export default function TeamPayments(props: ComponentProps<typeof Ledger>) {
  const { role } = useStudio();
  const { session } = useAccount();
  return role === 'owner' ||
    (role === 'custom' && hasNativeAccess(session.access, '/team-payments')) ? (
    <Ledger {...props} />
  ) : null;
}
export function TeamDocument() {
  const { role } = useStudio();
  const { session } = useAccount();
  return role === 'owner' ||
    (role === 'custom' &&
      hasNativeAccess(session.access, '/team-payments/document')) ? (
    <Paper />
  ) : null;
}
