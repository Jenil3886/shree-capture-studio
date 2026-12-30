import { useAccount } from '../../auth/account';
import { hasNativeAccess } from '../../iam/accessRoles';
import { lazy, Suspense, type ComponentProps } from 'react';
import { useStudio } from '../../../store/store';

const Ledger = lazy(() => import('./TeamLedger'));
const Paper = lazy(async () => ({
  default: (await import('./TeamLedger')).TeamDocument,
}));

export default function TeamPayments(props: ComponentProps<typeof Ledger>) {
  const { role } = useStudio();
  const { session } = useAccount();
  return role === 'owner' ||
    (role === 'custom' && hasNativeAccess(session.access, '/team-payments')) ? (
    <Suspense fallback={<p role="status">Loading team payments…</p>}>
      <Ledger {...props} />
    </Suspense>
  ) : null;
}
export function TeamDocument() {
  const { role } = useStudio();
  const { session } = useAccount();
  return role === 'owner' ||
    (role === 'custom' &&
      hasNativeAccess(session.access, '/team-payments/document')) ? (
    <Suspense fallback={<p role="status">Loading document…</p>}>
      <Paper />
    </Suspense>
  ) : null;
}
