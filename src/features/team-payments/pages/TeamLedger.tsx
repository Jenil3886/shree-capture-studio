import {
  LoadingCards,
  LoadingRows,
} from '../../../components/ui/loading/LoadingSkeleton';
import { useAccount } from '../../auth/account';
import { PageTitle } from '../../../components/ui/ContextIcon';
import {
  FilterBar,
  choice,
  namedChoice,
  range,
} from '../../../components/navigation/FilterBar';
import './teamPayments.css';
import { Fragment, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '../../../hooks/useQuery';
import { dateLabel } from '../../../utils/dates';
import { Panel, Rows, StatusBadge } from '../../../components/ui/ui';
import { Button, Tabs } from '../../../components/ui/controls/Fields';
import {
  type Action,
  type Ledger,
  actions,
  path,
  price,
  type Row,
  type Kind,
} from '../teamLedgerModel';
import { Modal, options } from '../components/TeamPaymentDialog';

type Context = {
  children?: ReactNode;
  member?: string;
  rates?: boolean;
  project?: string;
  assignment?: string;
};

const views = [
  'Overview',
  'Pending approvals',
  'Outstanding',
  'Upcoming settlements',
  'Partially paid',
  'Paid',
  'Advances',
  'Payment history',
  'Activity & documents',
];

export default function LedgerView({
  member,
  rates,
  project,
  assignment,
  children,
}: Context) {
  const { session } = useAccount();
  const [modal, open] = useState<Action>();
  const [search, navigate] = useSearchParams();
  // Embedded ledgers must never overwrite their parent screen's filters.
  const standalone = !member && !project && !assignment && !rates;
  const [local, setLocal] = useState(new URLSearchParams());
  const state = standalone ? search : local;
  const tab = views.find((t) => t === state.get('tab')) ?? views[0];
  const page = Number(state.get('page') || 0);
  const filters = Object.fromEntries(
    [
      'q',
      'role',
      'member',
      'project',
      'status',
      'start',
      'end',
      'sort',
    ].flatMap((k) => (state.has(k) ? [[k, state.get(k)!]] : [])),
  );
  function update(patch: Record<string, string | undefined>, replace = false) {
    const next = new URLSearchParams(state);
    next.delete('page');
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (standalone) navigate(next, { replace });
    else setLocal(next);
  }
  const setPage = (p: number) => update({ page: p ? String(p) : '' });
  const nav = useNavigate();
  const params = new URLSearchParams({
    view: rates ? 'rates' : 'list',
    page: String(page),
    tab,
  });
  for (const [k, v] of Object.entries({
    ...filters,
    ...(member && { member }),
    ...(assignment && { assignment }),
    ...(project && { project }),
  }))
    if (v) params.set(k, v);
  type Page = Ledger & {
    pageInfo: {
      metrics: [string, number][];
      n: number;
      last: number;
      current: number;
      roles: string[];
      statuses: string[];
      projects: { id: string; name: string }[];
      labels: { id: string; label: string }[];
      numbers: { id: string; number: string }[];
    };
  };
  const {
    data: l,
    error,
    loading,
    reload,
  } = useQuery<Page>('team-payments?' + params);
  if (error)
    return (
      <p role="alert">
        {error} <Button onClick={reload}>Retry</Button>
      </p>
    );
  if (!l)
    return (
      <div className="stack">
        {standalone && <PageTitle icon="wallet">Team Payments</PageTitle>}
        <LoadingCards label="Loading team balances…" count={8} />
        {!assignment && (
          <>
            <div className="hidden md:block">
              <Tabs
                label="Team account views"
                values={views}
                value={tab}
                onChange={(tab) => update({ tab })}
              />
            </div>
            <select
              aria-label="Team account view"
              className="md:hidden"
              value={tab}
              onChange={(e) => update({ tab: e.target.value })}
            >
              {options(views)}
            </select>
            <FilterBar
              label="Search team payments"
              placeholder="Member, work or reference"
              values={filters}
              onChange={(patch) => update(patch, true)}
            />
          </>
        )}
        <LoadingRows
          label="Loading team ledger…"
          columns={['2fr', '1fr', '1fr', '1fr', '1fr']}
          pagination
        />
      </div>
    );
  const members = l.members;
  const person = (key: string) => members.find((m) => m.id === key);
  const name = (key: string) => person(key)?.name || 'Former member';
  const who = member || filters.member,
    where = project || filters.project;
  const main = !member && !project && !assignment;
  const grant = session.access?.['team-payments'];
  const canPerform = ({ type, member, r, p }: Action) => {
    if (
      session.memberId &&
      (member || r?.member || p?.member) === session.memberId &&
      ['terms', 'approve', 'pay', 'apply', 'exclude'].includes(type)
    )
      return false;
    if (session.role !== 'custom') return true;
    if (grant?.scope !== 'all' || !grant.details) return false;
    switch (type) {
      case 'terms':
      case 'exclude':
        return grant.edit === true;
      case 'approve':
        return grant.approve === true;
      case 'pay':
        return grant.pay === true;
      case 'apply':
        return grant.allocate === true;
      default:
        return false;
    }
  };
  const button = (
    action: Action,
    title = actions[action.type],
    primary = false,
  ) =>
    canPerform(action) ? (
      <Button
        className={primary ? 'btn primary' : 'btn'}
        disabled={loading}
        onClick={() => open(action)}
      >
        {title}
      </Button>
    ) : null;
  const dialog = modal && canPerform(modal) && (
    <Modal
      ledger={l}
      action={modal}
      close={() => open(undefined)}
      done={(doc) => {
        open(undefined);
        reload();
        if (doc && (session.role !== 'custom' || grant?.download))
          nav(path + doc);
      }}
    />
  );
  if (member && rates)
    return (
      <div className="stack">
        <Panel
          title="Payment basis"
          action={button({ type: 'basis', member }, 'Change basis')}
        >
          <p>
            {person(member)?.basis} · Per-assignment fees always require an
            agreement.
          </p>
        </Panel>
        <Panel
          title="Default rates"
          action={button({ type: 'rate', member }, 'Add rate', true)}
        >
          <p className="text-muted">
            The latest effective rate suggests a starting point. Existing
            agreements stay unchanged.
          </p>
          <Rows
            head={['Role / service', 'Model', 'Effective', 'Rate', 'Actions']}
            rows={l.rates
              .filter((r) => r.member === member)
              .reverse()
              .sort((a, b) => b.effective.localeCompare(a.effective))
              .map((rate) => [
                <>
                  {rate.role}
                  <p>{rate.service}</p>
                </>,
                rate.unit,
                dateLabel(rate.effective),
                price(rate.rate),
                <div className="actions">
                  {button({ type: 'rate', member, rate }, 'Update')}
                  {button({ type: 'retire', member, rate }, 'Retire')}
                </div>,
              ])}
            emptyLabel="No default rates. You can agree a fee directly on an assignment."
          />
        </Panel>
        {dialog}
      </div>
    );
  const scope = !!(where || assignment);
  const {
    metrics,
    n,
    last,
    current,
    roles,
    statuses,
    projects,
    labels,
    numbers,
  } = l.pageInfo;
  const activity = tab === views[8],
    cash = tab === views[6] || tab === views[7];
  const entries = l.events,
    payments = l.payments,
    list = l.rows;
  const allocationLabel = (id: string) =>
    labels.find((row) => row.id === id)?.label;
  const command = (r: Row) => {
    const b = (type: Kind, title?: string) => button({ type, r }, title);
    if (r.coveredBy) return <span>Included in job fee</span>;
    return (
      <div className="grid justify-items-start gap-1">
        {r.stopped && !r.closed
          ? b('close', 'Review settlement')
          : r.pending > 0
            ? b('approve', 'Approve ' + price(r.pending))
            : r.due
              ? b('pay', 'Pay')
              : !r.terms && !r.excluded && !r.closed
                ? b('terms', 'Set fee')
                : r.terms?.propose
                  ? b('terms', 'Review proposal')
                  : null}
        {r.due > 0 &&
          (r.pending > 0 || (r.stopped && !r.closed)) &&
          b('pay', 'Pay approved')}
        <details>
          <summary className="cursor-pointer text-accent">Details</summary>
          <div className="mt-2 grid gap-2 text-xs">
            <p>
              {r.accepted} of {r.quantity} {r.unit || 'functions'} accepted
            </p>
            {r.snapshot?.tasks && r.snapshot.tasks.length > 1 && (
              <p>Fixed fee for {r.snapshot.tasks.length} assignments</p>
            )}
            {r.terms && (
              <p>
                {r.terms.quantity} × {price(r.terms.rate)} / {r.terms.unit} ·{' '}
                {r.terms.service}
              </p>
            )}
            <p>
              Adjustments {price(r.adjustments)}
              <br />
              Reimbursements {price(r.reimbursed)}
            </p>
            {!r.stopped && !r.closed && (
              <>
                {!r.earned &&
                  (r.terms || r.excluded) &&
                  b('terms', 'Edit terms')}
                {!r.earned && b('exclude')}
                {((r.terms && !r.terms.propose) || r.excluded) &&
                  b('adjust', 'Adjust')}
              </>
            )}
            <Link to={'/team-members/' + r.member} className="text-accent">
              Member profile ↗
            </Link>
          </div>
        </details>
      </div>
    );
  };
  const documentLink = (id: string, number: string) =>
    session.role === 'custom' && !grant?.download ? (
      <span>{number}</span>
    ) : (
      <Link className="font-semibold text-accent underline" to={path + id}>
        {number}
      </Link>
    );
  return (
    <div className="team-account stack min-w-0 [overflow-wrap:anywhere]">
      {/* Re-read project economics after the same ledger revision changes. */}
      <Fragment key={l.version}>{children}</Fragment>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {main ? (
            <PageTitle icon="coins">Team Payments</PageTitle>
          ) : (
            <h2>Team compensation</h2>
          )}
          <p className="text-xs text-muted">
            Current balances ·{' '}
            {scope
              ? 'Allocated to this work'
              : 'Includes approved reimbursements'}
            {who ? ' · ' + name(who) : ''}
          </p>
        </div>
        <div className="actions">
          {who && (
            <>
              {l.members.find((member) => member.id === who)?.basis ===
                'Fixed salary' && button({ type: 'salary', member: who })}
              {button({ type: 'statement', member: who })}
              {button({ type: 'summary', member: who })}
            </>
          )}
          {main && <Button onClick={reload}>Refresh</Button>}
          {!assignment &&
            button({ type: 'pay', member: who }, 'Record payment', true)}
        </div>
      </div>
      <dl
        className={
          'grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line xl:flex ' +
          (scope ? 'sm:grid-cols-3' : 'sm:grid-cols-4')
        }
      >
        {metrics.map(([title, value]) => (
          <div
            key={title}
            className={
              'min-w-0 flex-1 p-2.5 xl:p-3 ' +
              (title === 'Outstanding'
                ? 'bg-selected text-selected-ink'
                : 'bg-surface')
            }
          >
            <dt className="text-xs">{title}</dt>
            <dd className="mt-1 text-base font-semibold tabular-nums">
              {price(value)}
            </dd>
          </div>
        ))}
      </dl>
      {!assignment && (
        <>
          <div className="hidden md:block">
            <Tabs
              label="Team account views"
              values={views}
              value={tab}
              onChange={(t) => {
                update({ tab: t });
              }}
            />
          </div>
          <select
            aria-label="Team account view"
            className="md:hidden"
            value={tab}
            onChange={(e) => {
              update({ tab: e.target.value });
            }}
          >
            {options(views)}
          </select>
          <FilterBar
            label="Search team payments"
            placeholder="Member, work or reference"
            values={{
              ...filters,
              from: filters.start || '',
              to: filters.end || '',
            }}
            onChange={({ from, to, ...patch }) => {
              update(
                {
                  ...filters,
                  ...patch,
                  start: from ?? filters.start,
                  end: to ?? filters.end,
                },
                true,
              );
            }}
            fields={[
              ...(!member ? [namedChoice('member', 'Member', members)] : []),
              choice('role', 'Professional role', roles),
              ...(!project
                ? [namedChoice('project', 'Project', projects)]
                : []),
              choice('status', 'Status', statuses),
              ...range(
                ...(activity
                  ? ['Activity from', 'Activity to']
                  : cash
                    ? ['Transfer from', 'Transfer to']
                    : ['Due / work from', 'Due / work to']),
              ),
              {
                ...choice('sort', 'Sort', ['Member', 'Amount', 'Newest']),
                empty: 'Default',
              },
            ]}
          />
        </>
      )}
      <Panel
        className={!cash && !activity ? 'team-work' : ''}
        title={tab + ' · ' + n}
      >
        {activity ? (
          <Rows
            head={['When / actor', 'Member', 'Activity', 'Details', 'Document']}
            rows={entries.map((e) => {
              const o = e.op;
              return [
                <>
                  {new Date(e.at).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}
                  <p className="text-xs">{e.actor}</p>
                </>,
                name(e.member),
                <>
                  {e.title ||
                    o.kind ||
                    (o.type === 'earn'
                      ? 'Work accepted'
                      : o.propose
                        ? 'Proposed'
                        : actions[o.type as Kind] || o.type)}
                  {Boolean(e.settled?.length) && <p>Balance settled</p>}
                </>,
                <>
                  {o.assignment && <p>{allocationLabel(o.assignment)}</p>}
                  {[
                    o.role,
                    o.basis,
                    o.coverage,
                    o.category,
                    o.proof,
                    o.rate && price(o.rate),
                    o.unit,
                    o.quantity,
                    o.amount && price(o.amount),
                    e.earned && 'Earned ' + price(e.earned),
                    e.approved && 'Approved ' + price(e.approved),
                    o.reason,
                    o.note,
                    o.repeat,
                    numbers.find((p) => p.id === o.source)?.number,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </>,
                e.number ? documentLink(e.id, e.number) : '—',
              ];
            })}
            emptyLabel="No financial activity in this view."
          />
        ) : cash ? (
          <Rows
            head={[
              'Voucher',
              'Member / allocations',
              'Method',
              'Net paid',
              'Advance',
              'Actions',
            ]}
            rows={payments.map((p) => [
              <>
                {documentLink(p.id, p.number)}
                <p className="text-xs">{dateLabel(p.date)}</p>
              </>,
              <>
                <strong>{name(p.member)}</strong>
                {p.allocations.map((a) => (
                  <p key={a.assignment} className="text-xs">
                    {allocationLabel(a.assignment)} · {price(a.amount)}
                  </p>
                ))}
                {p.note}
              </>,
              <>
                {p.mode}
                <p>{p.reference}</p>
              </>,
              price(p.net),
              price(p.available),
              <div className="actions">
                {p.available > 0 && button({ type: 'apply', p })}
                {p.net > 0 && button({ type: 'reverse', p }, 'Correct')}
                {button({ type: 'ack', p }, 'Acknowledgement')}
              </div>,
            ])}
            emptyLabel="No matching team payments."
          />
        ) : (
          <Rows
            head={[
              'Member / work',
              'Status',
              'Agreed',
              'Earned',
              'Approved',
              'Applied',
              'Outstanding',
              'Actions',
            ]}
            rows={list.map((r) => [
              <>
                <strong>{name(r.member)}</strong>
                <p className="text-xs text-muted">
                  {r.snapshot?.role || r.role}
                </p>
                <Link
                  className="text-accent"
                  to={
                    r.kind === 'editing'
                      ? '/delivery/' + r.projectId + '?tab=Assignments'
                      : '/assignments/' + r.id
                  }
                >
                  {r.project}
                </Link>
                <p className="max-w-56 text-xs text-muted">{r.label}</p>
              </>,
              <>
                <StatusBadge>{r.statusLabel}</StatusBadge>
                <p className="mt-1 text-xs text-muted">
                  {r.status}
                  {r.terms?.due && (
                    <>
                      <br />
                      Due {dateLabel(r.terms.due)}
                    </>
                  )}
                </p>
              </>,
              r.committed || r.excluded || r.closed ? price(r.committed) : '—',
              price(r.earned),
              price(r.approved),
              price(r.paid),
              <strong>{price(r.due)}</strong>,
              command(r),
            ])}
            emptyLabel="No matching assignments."
          />
        )}
        {last > 0 && (
          <div className="actions">
            <Button
              disabled={loading || !current}
              onClick={() => setPage(current - 1)}
            >
              Previous
            </Button>
            Page {current + 1} of {last + 1}
            <Button
              disabled={loading || current >= last}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </Panel>
      {dialog}
    </div>
  );
}

export { TeamDocument } from './TeamDocument';
