import {
  LoadingCards,
  LoadingRows,
} from '../../../components/ui/loading/LoadingSkeleton';
import {
  BillingInvoices,
  DocumentLink,
  PaymentHistory,
  ProjectBalances,
} from '../components/BillingTables';
import { hasNativeAccess } from '../../iam/accessRoles';
import { FinanceOptions, ExportPages } from './FinanceOptions';
import { ClientPicker } from '../../sales/sales';
import {
  FilterBar,
  updateQuery,
  choice,
  namedChoice,
  range,
} from '../../../components/navigation/FilterBar';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '../../../hooks/useQuery';
import { useStudioFeedback } from '../../../store/store';
import { useAccount } from '../../auth/account';
import { dateLabel } from '../../../utils/dates';
import { toPaise } from '../../../utils/currency';
import { Button, Tabs } from '../../../components/ui/controls/Fields';
import { Panel, csv } from '../../../components/ui/ui';
import { titles, price, sum, path, remainingSplits } from '../billingModel';
import { Edit } from '../components/BillingEditor';
import {
  type ScopedAccount,
  type Action,
  type Ledger,
  type Receipt,
  type Project,
  type History,
} from '../billingTypes';
import { Totals } from '../components/BillingTotals';

export function Billing({
  scoped,
  job,
  clientId,
  booking,
  timing,
  close,
}: {
  scoped?: ScopedAccount;
  job?: string;
  clientId?: string;
  booking?: string;
  timing?: boolean;
  close?: () => void;
}) {
  const studio = useStudioFeedback();
  const { session } = useAccount();
  const { role } = session;
  const grant = session.access?.payments;
  const canPerform = (type: Action['type']) => {
    if (role !== 'custom') return true;
    if (grant?.scope !== 'all' || !grant.details) return false;
    switch (type) {
      case 'collect':
        return grant.create === true;
      case 'allocate':
        return grant.allocate === true;
      case 'reverse':
        return grant.refund === true;
      case 'agreement':
      case 'adjust':
      case 'draft':
        return grant.edit === true;
      case 'issue':
      case 'statement':
        return grant.issue === true;
      default:
        return false;
    }
  };

  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [action, open] = useState<Action | undefined>(() =>
    params.has('new') && !job && !clientId
      ? { type: 'collect', client: params.get('client') || undefined }
      : undefined,
  );
  const main = !clientId && !job && !booking;
  const patch = (values: Record<string, string>) =>
    setParams(updateQuery(params, values), { replace: !values.page });
  const tab = main ? params.get('tab') || 'All payments' : 'All payments';
  const page = main ? Number(params.get('page') || 1) : 1;
  const who = clientId || (main ? params.get('who') || '' : '');
  const query = scoped?.filters ?? params;
  const q = query.get('q') || '',
    key = job || query.get(scoped ? 'project' : 'key') || '',
    mode = query.get('mode') || '';
  const period = { start: query.get('from') || '', end: query.get('to') || '' };
  const historyUrl =
    'billing?' +
    new URLSearchParams({
      view: 'history',
      tab,
      who,
      key,
      q,
      mode,
      from: period.start,
      to: period.end,
      page: String(page),
      selected: params.get('client') || '',
    });
  const {
    data: fetched,
    error,
    reload,
    loading: waiting,
  } = useQuery<Ledger>(
    scoped
      ? ''
      : booking
        ? 'billing?booking=' + encodeURIComponent(booking)
        : job
          ? 'billing?view=job&key=' + encodeURIComponent(job)
          : historyUrl,
  );
  const l: Ledger | undefined = scoped
    ? { ...scoped.ledger, revision: scoped.revision }
    : fetched;
  const clients = scoped
    ? [scoped.client]
    : (fetched?.clients ?? studio!.data.clients);
  const loading = scoped ? scoped.pending : waiting;
  const listInvoices =
    tab === 'Outstanding invoices' || tab === 'Partial payments';
  const balances = tab === 'Project balances';
  const toolbar = (
    <>
      {main && (
        <Tabs
          label="Payment views"
          values={[
            'All payments',
            'Photography',
            'Editing',
            'Outstanding invoices',
            'Partial payments',
            'Unallocated advances',
            'Project balances',
          ]}
          value={tab}
          onChange={(s) => {
            patch({ tab: s, mode: '' });
          }}
        />
      )}
      <FilterBar
        label="Search payments"
        placeholder="Client, project, reference"
        values={{ q, who, key, mode, from: period.start, to: period.end }}
        onChange={(patch) => {
          if (scoped) {
            const values: Record<string, string> = {
              payments: '',
              invoices: '',
              events: '',
              projects: '',
            };
            for (const [k, v] of Object.entries(patch))
              if (k !== 'who') values[k === 'key' ? 'project' : k] = v;
            scoped.patch(values);
            return;
          }
          setParams(updateQuery(params, patch), { replace: true });
        }}
        fields={[
          ...(main
            ? [
                {
                  ...namedChoice('who', 'Client', clients),
                  control: (value: string, change: (v: string) => void) => (
                    <ClientPicker
                      purpose={role === 'custom' ? 'payments' : undefined}
                      value={value}
                      label="Client"
                      empty="All"
                      onChange={(item) => change(item?.id || '')}
                    />
                  ),
                },
              ]
            : []),
          ...(!job
            ? [
                {
                  key: 'key',
                  label: 'Project',
                  searchable: true,
                  parent: 'who',
                  control: main
                    ? (
                        v: string,
                        change: (s: string) => void,
                        draft: Record<string, string>,
                      ) => (
                        <FinanceOptions
                          value={v}
                          change={change}
                          who={draft.who}
                        />
                      )
                    : undefined,
                  options: (l?.projects ?? [])
                    .filter((x) => !clientId || x.client === clientId)
                    .map((x) => ({
                      value: x.id,
                      label: x.name,
                      parent: x.client,
                    })),
                },
              ]
            : []),
          ...(!listInvoices && !balances
            ? [choice('mode', 'Method', ['Cash', 'UPI', 'Bank Transfer'])]
            : []),
          ...(!balances ? range() : []),
        ]}
      />
    </>
  );
  if (error || !l)
    return (
      <div className="stack min-w-0">
        <h2 className="text-xl">
          {main ? 'Payments & Outstanding' : 'Billing & Payments'}
        </h2>
        {!error && <LoadingCards label="Loading current balances…" count={6} />}
        {toolbar}
        {error ? (
          <div role="alert">
            {error} <Button onClick={reload}>Retry</Button>
          </div>
        ) : (
          <LoadingRows
            label="Loading payment history…"
            columns={['1fr', '2fr', '1fr', '1fr', '1fr']}
            pagination
          />
        )}
        {close && <Button onClick={close}>Close</Button>}
      </div>
    );
  const owner = role === 'owner';
  const p = l.projects.find((x) => x.id === (job || booking));
  const dismiss = () => {
    open(undefined);
    if (params.has('new')) {
      const next = new URLSearchParams(params);
      next.delete('new');
      next.delete('client');
      setParams(next, { replace: true });
    }
    close?.();
  };
  const dialog =
    (action && canPerform(action.type)) ||
    (booking && p && canPerform(timing ? 'timing' : 'collect')) ? (
      <Edit
        key={action?.type || booking}
        clients={clients}
        ledger={l}
        action={action || { type: timing ? 'timing' : 'collect', p }}
        close={dismiss}
        done={(id) => {
          dismiss();
          if (scoped) {
            if (!id) scoped.reload();
          } else {
            studio!.refresh();
            if (!booking) reload();
          }
          if (
            id &&
            (role !== 'custom' ||
              hasNativeAccess(session.access, '/documents/' + id))
          )
            nav('/documents/' + id);
        }}
      />
    ) : null;
  if (booking) return dialog || <Button onClick={close}>Close</Button>;

  const name = (id: string) =>
    clients.find((c) => c.id === id)?.name || 'Unknown client';
  const chosen =
    who || p?.client || l.projects.find((x) => x.id === key)?.client;
  const projects = l.projects.filter(
    (x) => (!chosen || x.client === chosen) && (!key || key === x.id),
  );
  const lookup = (id: string) => l.projects.find((x) => x.id === id);
  const relevant = (id: string) => projects.some((x) => x.id === id);
  const match = (date: string) =>
    !(
      (period.start && date < period.start) ||
      (period.end && date > period.end)
    );
  const filter = (s: string) =>
    s.toLowerCase().includes(q.toLowerCase().trim());
  const rows =
    scoped || main
      ? l.payments
      : l.payments
          .filter(
            (x) =>
              (!chosen || x.client === chosen) &&
              (!key || x.splits.some((s) => s.project === key)) &&
              (!mode || x.mode === mode) &&
              match(x.date) &&
              filter(
                [
                  name(x.client),
                  x.number,
                  x.reference,
                  x.note,
                  ...x.splits.flatMap((s) => [
                    lookup(s.project)?.name,
                    lookup(s.project)?.reference,
                  ]),
                ].join(' '),
              ),
          )
          .reverse();
  const invoiced =
    scoped || main
      ? l.documents
      : l.documents
          .filter(
            (b) =>
              relevant(b.project) &&
              match(b.date) &&
              filter(
                [
                  name(b.client),
                  b.number,
                  lookup(b.project)?.name,
                  lookup(b.project)?.reference,
                ].join(' '),
              ),
          )
          .reverse();
  const invoices = invoiced.filter((b) =>
    tab === 'Outstanding invoices'
      ? ['Unpaid', 'Partially paid'].includes(b.status)
      : tab === 'Partial payments'
        ? b.status === 'Partially paid'
        : true,
  );
  const payments = rows.filter((r) =>
    tab === 'Unallocated advances'
      ? r.available > 0
      : ['Photography', 'Editing'].includes(tab)
        ? r.splits.some((s) => lookup(s.project)?.kind === tab)
        : true,
  );
  const account =
    scoped?.ledger ?? (main && l.totals ? { totals: l.totals } : undefined);
  const totals = (
    k: 'agreed' | 'paid' | 'billed' | 'remaining' | 'receivable' | 'unbilled',
  ) =>
    account && k !== 'remaining'
      ? account.totals[k]
      : sum(projects.map((x) => x[k] || 0));
  const full = l.payments.filter((r) => !chosen || r.client === chosen);
  const pick = (a: Action, label = titles[a.type], primary = false) =>
    canPerform(a.type) ? (
      <Button
        disabled={loading}
        className={primary ? 'btn primary' : 'btn'}
        destructive={a.type === 'void' || a.type === 'reverse'}
        onClick={() => open(a)}
      >
        {label}
      </Button>
    ) : null;
  const filteredProjects = projects.filter((x) =>
    filter(
      [x.name, name(x.client), x.reference, x.number].filter(Boolean).join(' '),
    ),
  );
  const count =
    l.count ??
    (listInvoices
      ? invoices.length
      : balances
        ? filteredProjects.length
        : payments.length);
  const visibleAmount = (r: Receipt) =>
    r.visiblePaise ??
    (key || ['Editing', 'Photography'].includes(tab)
      ? sum(
          r.splits
            .filter(
              (s) =>
                (!key || s.project === key) &&
                (!['Editing', 'Photography'].includes(tab) ||
                  lookup(s.project)?.kind === tab),
            )
            .map((s) => s.paise),
        )
      : tab === 'Unallocated advances'
        ? r.available
        : toPaise(r.amount));
  const projectOffset = (Number(scoped?.filters.get('projects') || 1) - 1) * 25;
  const canOpen = (target: string) =>
    role !== 'custom' || hasNativeAccess(session.access, target.split('?')[0]);
  const projectPath = (project: Project) =>
    role === 'custom' ? path(project).split('?')[0] : path(project);
  const projectRows = (
    <ProjectBalances
      projects={
        scoped
          ? filteredProjects.slice(projectOffset, projectOffset + 25)
          : filteredProjects
      }
      canOpen={canOpen}
      projectPath={projectPath}
      pick={pick}
    />
  );
  const bills = (
    <BillingInvoices
      invoices={invoices}
      name={name}
      lookup={lookup}
      pick={pick}
      owner={owner}
    />
  );
  const records = (
    <PaymentHistory
      payments={payments}
      advanceOnly={tab === 'Unallocated advances'}
      canOpen={canOpen}
      name={name}
      lookup={lookup}
      pick={pick}
      visibleAmount={visibleAmount}
      canReverse={owner || (role === 'custom' && canPerform('reverse'))}
      refundLabel={role === 'custom' ? 'Record refund' : 'Correct / refund'}
      canRelease={(r) =>
        owner &&
        remainingSplits(l, r).some((s) => lookup(s.project)?.kind === 'Editing')
      }
    />
  );
  return (
    <div className="stack min-w-0 [overflow-wrap:anywhere]">
      {dialog}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl">
            {main
              ? 'Payments & Outstanding'
              : job
                ? 'Billing & Payments'
                : 'Client account'}
          </h2>
          <p className="text-xs text-muted">
            {role === 'custom' && grant?.scope === 'own'
              ? 'Receipts recorded by this account'
              : role === 'custom' && grant?.scope === 'assigned'
                ? 'Balances and allocations for assigned projects'
                : 'Current balances · Invoice due excludes unbilled work'}
          </p>
        </div>
        <div className="actions">
          {!job && chosen && pick({ type: 'statement', client: chosen })}
          {(!job || (p && (!p.cancelled || p.settled))) &&
            pick(
              { type: 'collect', p, client: chosen },
              '+ Record payment',
              true,
            )}
        </div>
      </div>
      <Totals
        values={
          p
            ? [
                ['Agreed total', p.agreed],
                ['Billed', p.billed],
                ['Received', p.paid],
                ['Invoice due', p.receivable],
                ['Unbilled', p.unbilled],
                ['Agreement balance', p.remaining],
              ]
            : [
                ['Agreed value', totals('agreed')],
                ['Billed', totals('billed')],
                [
                  key ? 'Applied' : 'Net received',
                  key
                    ? totals('paid')
                    : (account?.totals.paid ??
                      sum(full.map((r) => toPaise(r.amount)))),
                ],
                ['Invoice due', totals('receivable')],
                ['Unbilled', totals('unbilled')],
                [
                  'Client advances',
                  account?.totals.advances ?? sum(full.map((r) => r.available)),
                ],
              ]
        }
      />
      {p && 'pricing' in p && (
        <Panel
          title={p.pricing + ' pricing'}
          action={
            canOpen('/clients/' + p.client) && (
              <Link to={'/clients/' + p.client} className="text-accent">
                Client account ↗
              </Link>
            )
          }
        >
          <p>
            Base {price(p.subtotal)} · Additional charges {price(p.extra)} ·
            Discounts {price(p.discount)}
          </p>
          {p.lines.map((line, i) => (
            <p key={i} className="text-sm text-muted">
              {line.label} · {line.units} {line.unit} × {price(line.rate)}
            </p>
          ))}
          {p.adjustments.map((e, i) => (
            <p key={i}>
              {e.reason} · {price(e.paise!)}
            </p>
          ))}
          {p.cancelled && (
            <p>
              {p.settled
                ? 'Settlement recorded'
                : p.structured
                  ? 'Cancelled · Original agreement preserved'
                  : 'Cancelled · Owner settlement required'}
            </p>
          )}
          <div className="actions">
            {p.invoice ? (
              <DocumentLink
                id={p.invoice}
                label={'View / PDF / share · ' + p.number}
              />
            ) : (
              <>
                {!p.structured && !p.cancelled && (
                  <>
                    {(owner || p.agreed === null) &&
                      pick({ type: 'agreement', p })}
                    {p.agreed !== null && pick({ type: 'adjust', p })}
                  </>
                )}
                {!p.structured &&
                  owner &&
                  p.cancelled &&
                  pick({ type: 'settle', p })}
                {!!p.agreed &&
                  (!p.cancelled || p.settled) &&
                  pick(
                    { type: 'draft', p },
                    p.draft ? 'Edit draft' : 'Create invoice',
                  )}
                {p.draft &&
                  (!p.cancelled || p.settled) &&
                  pick({ type: 'issue', p }, 'Issue invoice', true)}
              </>
            )}
          </div>
          {p.draft && (
            <p className="text-muted">
              Draft · {p.draft.reason}{' '}
              {p.draft.due && '· Due ' + dateLabel(p.draft.due)}
            </p>
          )}
        </Panel>
      )}
      {toolbar}
      {(clientId || balances) && (
        <Panel title="Project balances">
          {projectRows}
          {scoped?.pager('projects', filteredProjects.length)}
        </Panel>
      )}
      {(!main || listInvoices) && (
        <Panel title="Invoice history" tone="slate" icon="estimate">
          {bills}
          {scoped?.pager('invoices', scoped.ledger.counts.invoices)}
        </Panel>
      )}
      {!listInvoices && !balances && (
        <Panel
          title={
            'Payment history · ' +
            price(account?.totals.visible ?? sum(payments.map(visibleAmount)))
          }
          action={
            role === 'custom' && !grant?.export ? undefined : main ? (
              <ExportPages<History>
                disabled={loading}
                name="payments"
                url={role === 'custom' ? historyUrl + '&export=1' : historyUrl}
                head={['Date', 'Type', 'Receipt', 'Method', 'Amount']}
                read={(data) => ({
                  total: data.count,
                  rows: data.payments.map((r) => [
                    r.date,
                    r.kind,
                    r.number,
                    r.mode,
                    r.visiblePaise! / 100,
                  ]),
                })}
              />
            ) : (
              <Button
                disabled={loading}
                onClick={
                  scoped
                    ? scoped.exportPayments
                    : () =>
                        csv('payments', [
                          ['Date', 'Type', 'Receipt', 'Method', 'Amount'],
                          ...payments.map((r) => [
                            r.date,
                            r.kind,
                            r.number,
                            r.mode,
                            visibleAmount(r) / 100,
                          ]),
                        ])
                }
              >
                Export CSV
              </Button>
            )
          }
        >
          {records}
          {scoped?.pager('payments', scoped.ledger.counts.payments)}
        </Panel>
      )}
      {main && count > 15 && (
        <div className="actions">
          <Button
            disabled={page === 1}
            onClick={() => patch({ page: String(page - 1) })}
          >
            Previous
          </Button>
          {page} / {Math.ceil(count / 15)}
          <Button
            disabled={page * 15 >= count}
            onClick={() => patch({ page: String(page + 1) })}
          >
            Next
          </Button>
        </div>
      )}
      {!main && (
        <details className="panel">
          <summary className="cursor-pointer">Financial history</summary>
          {(scoped
            ? l.events
            : l.events
                .filter(
                  (e) =>
                    e.client === chosen &&
                    (!key ||
                      e.project === key ||
                      e.splits?.some((s) => s.project === key)),
                )
                .reverse()
          ).map((e, i) => (
            <p className="border-t border-line py-2 text-sm" key={i}>
              {new Date(e.at).toLocaleString('en-IN')} · {e.actor} · {e.type}{' '}
              {e.paise != null && price(e.paise)} · {e.reason}{' '}
              {e.doc && e.type === 'statement' && (
                <DocumentLink id={e.doc} label="View statement" />
              )}
            </p>
          ))}
          {scoped?.pager('events', scoped.ledger.counts.events)}
        </details>
      )}
    </div>
  );
}
