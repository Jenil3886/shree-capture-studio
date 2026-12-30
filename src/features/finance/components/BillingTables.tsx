import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Rows, StatusBadge } from '../../../components/ui/ui';
import { dateLabel } from '../../../utils/dates';
import { useAccount } from '../../auth/account';
import { hasNativeAccess } from '../../iam/accessRoles';
import { price } from '../billingModel';
import type { Action, Ledger, Project, Receipt } from '../billingTypes';

type CanOpen = (path: string) => boolean;
type ClientName = (id: string) => string;
type ProjectLookup = (id: string) => Project | undefined;
type PickAction = (action: Action, label?: string) => ReactNode;

export function DocumentLink({ id, label }: { id: string; label: string }) {
  const { session } = useAccount();
  if (
    !id ||
    (session.role === 'custom' &&
      !hasNativeAccess(session.access, '/documents/' + id))
  )
    return <span>{label}</span>;
  return (
    <Link className="font-medium text-accent underline" to={'/documents/' + id}>
      {label} ↗
    </Link>
  );
}

export function ProjectBalances({
  projects,
  canOpen,
  projectPath,
  pick,
}: {
  projects: Project[];
  canOpen: CanOpen;
  projectPath: (project: Project) => string;
  pick: PickAction;
}) {
  return (
    <Rows
      head={['Project', 'Agreed', 'Billed', 'Applied', 'Invoice due', 'Action']}
      rows={projects.map((x) => [
        canOpen(projectPath(x)) ? (
          <Link className="text-accent" to={projectPath(x)}>
            {x.name}
            {x.cancelled && ' · Cancelled'}
          </Link>
        ) : (
          <span>
            {x.name}
            {x.cancelled && ' · Cancelled'}
          </span>
        ),
        price(x.agreed),
        price(x.billed),
        price(x.paid),
        price(x.receivable),
        x.remaining > 0 && (!x.cancelled || x.settled)
          ? pick({ type: 'collect', p: x }, 'Collect')
          : '—',
      ])}
    />
  );
}

export function BillingInvoices({
  invoices,
  name,
  lookup,
  pick,
  owner,
}: {
  invoices: Ledger['documents'];
  name: ClientName;
  lookup: ProjectLookup;
  pick: PickAction;
  owner: boolean;
}) {
  return (
    <Rows
      head={[
        'Invoice',
        'Client / project',
        'Issued',
        'Total',
        'Status',
        'Action',
      ]}
      rows={invoices.map((b) => [
        <DocumentLink id={b.id} label={b.number} />,
        name(b.client) + ' · ' + lookup(b.project)?.name,
        dateLabel(b.date),
        price(b.total),
        <StatusBadge>{b.status}</StatusBadge>,
        <div className="actions">
          {['Unpaid', 'Partially paid'].includes(b.status) &&
            pick({ type: 'collect', p: lookup(b.project) }, 'Collect')}
          {owner &&
            lookup(b.project)?.invoice === b.id &&
            pick({ type: 'void', p: lookup(b.project) }, 'Void')}
        </div>,
      ])}
    />
  );
}

export function PaymentHistory({
  payments,
  advanceOnly,
  canOpen,
  name,
  lookup,
  pick,
  visibleAmount,
  canReverse,
  refundLabel,
  canRelease,
}: {
  payments: Receipt[];
  advanceOnly: boolean;
  canOpen: CanOpen;
  name: ClientName;
  lookup: ProjectLookup;
  pick: PickAction;
  visibleAmount: (receipt: Receipt) => number;
  canReverse: boolean;
  refundLabel: string;
  canRelease: (receipt: Receipt) => boolean;
}) {
  return (
    <Rows
      head={[
        'Receipt / date',
        'Client / allocation',
        'Method',
        advanceOnly ? 'Available amount' : 'Amount',
        'Actions',
      ]}
      rows={payments.map((r) => [
        <>
          <DocumentLink id={r.receiptId} label={r.number} />
          <p className="text-xs text-muted">
            {dateLabel(r.date)} · {r.kind}
          </p>
        </>,
        <>
          {canOpen('/clients/' + r.client) ? (
            <Link to={'/clients/' + r.client} className="font-medium">
              {name(r.client)}
            </Link>
          ) : (
            <span className="font-medium">{name(r.client)}</span>
          )}
          {r.splits.map((s, i) => (
            <p className="text-xs text-muted" key={i}>
              {lookup(s.project)?.name} · {price(s.paise)}
            </p>
          ))}
          {r.available > 0 && (
            <p className="text-accent">Advance · {price(r.available)}</p>
          )}
          {r.note && <small>{r.note}</small>}
        </>,
        <>
          {r.mode}
          <p className="text-xs text-muted">{r.reference}</p>
        </>,
        price(visibleAmount(r)),
        <div className="actions">
          {r.available > 0 && pick({ type: 'allocate', r })}
          {canReverse && r.kind === 'Payment' && r.left > 0 && (
            <>
              {pick({ type: 'reverse', r }, refundLabel)}
              {canRelease(r) && pick({ type: 'release', r })}
            </>
          )}
        </div>,
      ])}
    />
  );
}
