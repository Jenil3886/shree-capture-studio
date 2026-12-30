import { LoadingProfile } from '../../../components/ui/loading/LoadingSkeleton';
import { useAccount } from '../../auth/account';
import { useState, useRef, useEffect } from 'react';
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { studioRequest, StudioRequestError } from '../../../services/http/api';
import { dateLabel } from '../../../utils/dates';
import { money } from '../../../utils/currency';
import { type Client } from '../../../types/model';
import {
  Button,
  Input,
  Textarea,
} from '../../../components/ui/controls/Fields';
import {
  Action,
  Dialog,
  DialogActions,
  Field,
  Heading,
  Panel,
  Rows,
  csv,
} from '../../../components/ui/ui';
import { useClientRead } from './Clients';
import { Billing } from '../../finance/pages/Billing';
import { type ClientLedger } from '../../finance/billingTypes';
import { JobLinks } from '../../editing/components/JobLinks';

type Profile = {
  revision: number;
  client: Client;
  account: ClientLedger;
  jobs: {
    total: number;
    items: {
      id: string;
      name: string;
      ref: string;
      scope: string[];
      stage: string;
    }[];
  };
  counts: { bookings: number; estimates: number };
  bookings: {
    id: string;
    status: string;
    name?: string;
    dates: string[];
    balancePaise: number;
  }[];
  estimates: { id: string; accepted: boolean; totalPaise: number }[];
};
// The project selector and payment allocation form need all eligible targets,
// even when a single client has more than a page of bookings.
async function readProfile(path: string, signal: AbortSignal) {
  const data = await studioRequest<Profile>(path, undefined, signal);
  const { projects, counts } = data.account;
  for (let n = 2; projects.length < counts.projects; n++) {
    const page = await studioRequest<{
      items: ClientLedger['projects'];
      revision: number;
      total: number;
    }>(path + '&projectPage=' + n, undefined, signal);
    if (
      page.revision !== data.revision ||
      page.total !== counts.projects ||
      !page.items.length
    )
      throw new Error('Projects changed. Refresh this client.');
    projects.push(...page.items);
  }
  return data;
}
type Contact = {
  revision: number;
  client: Pick<Client, 'id' | 'name'> &
    Partial<Pick<Client, 'phone' | 'address'>>;
};
const readContact = (path: string, signal: AbortSignal) =>
  studioRequest<Contact>(path, undefined, signal);

function ContactDetails({ verified }: { verified: boolean }) {
  const { id } = useParams();
  const { state } = useLocation();
  const { session } = useAccount();
  const canEdit =
    session.access?.clients?.scope === 'all' && session.access.clients.contact;
  const { data, status, reload } = useClientRead(
    'clients/' + encodeURIComponent(id ?? ''),
    verified,
    readContact,
  );
  return (
    <>
      <Link
        to={{ pathname: '/clients', search: state?.search || '' }}
        state={{ previous: state?.previous }}
        className="text-accent"
      >
        ← Back to Clients
      </Link>
      {data && (
        <>
          <Heading
            title={data.client.name}
            eyebrow="Client Directory"
            actions={canEdit && <EditContact record={data} reload={reload} />}
          />
          {(data.client.phone || data.client.address) && (
            <Panel title="Contact details">
              {data.client.phone && <p>{data.client.phone}</p>}
              {data.client.address && <p>{data.client.address}</p>}
            </Panel>
          )}
        </>
      )}
      {status}
    </>
  );
}

function EditContact({
  record,
  reload,
}: {
  record: Contact;
  reload: () => void;
}) {
  const [draft, edit] = useState<Pick<Client, 'name' | 'phone' | 'address'>>();
  const [busy, save] = useState(false);
  const [error, fail] = useState('');
  const request = useRef({ body: '', id: '' });
  const { client } = record;
  return (
    <>
      <Button
        type="button"
        onClick={() => {
          fail('');
          request.current = { body: '', id: '' };
          edit({
            name: client.name,
            phone: client.phone ?? '',
            address: client.address ?? '',
          });
        }}
      >
        Edit contact details
      </Button>
      {draft && (
        <Dialog
          title="Edit contact details"
          busy={busy}
          onClose={() => edit(undefined)}
        >
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;
              const command = {
                type: 'client.updateContact',
                id: client.id,
                contact: draft,
              };
              const body = JSON.stringify(command);
              if (request.current.body !== body)
                request.current = { body, id: crypto.randomUUID() };
              save(true);
              fail('');
              try {
                await studioRequest('commands?response=receipt', {
                  command,
                  requestId: request.current.id,
                  revision: record.revision,
                });
                edit(undefined);
                reload();
              } catch (cause) {
                if (cause instanceof StudioRequestError && cause.status === 409)
                  reload();
                fail(
                  cause instanceof Error
                    ? cause.message
                    : 'Unable to update contact details.',
                );
              } finally {
                save(false);
              }
            }}
          >
            <Field label="Client name">
              <Input
                required
                value={draft.name}
                onChange={(event) =>
                  edit({ ...draft, name: event.target.value })
                }
              />
            </Field>
            <Field label="Mobile number">
              <Input
                type="tel"
                value={draft.phone}
                onChange={(event) =>
                  edit({ ...draft, phone: event.target.value })
                }
              />
            </Field>
            <Field label="Address">
              <Textarea
                value={draft.address}
                onChange={(event) =>
                  edit({ ...draft, address: event.target.value })
                }
              />
            </Field>
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
            <DialogActions>
              <Button className="btn primary" disabled={busy}>
                Save contact
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}

export default function ClientProfile({ verified }: { verified: boolean }) {
  const { session } = useAccount();
  return session.role === 'custom' ? (
    <ContactDetails verified={verified} />
  ) : (
    <FullClientProfile verified={verified} />
  );
}

function FullClientProfile({ verified }: { verified: boolean }) {
  const { id } = useParams();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = new URLSearchParams();
  for (const k of [
    'jobs',
    'bookings',
    'estimates',
    'payments',
    'invoices',
    'events',
    'q',
    'project',
    'mode',
    'from',
    'to',
  ]) {
    const value = params.get(k);
    if (value) filters.set(k, value);
  }
  const path = 'clients/' + encodeURIComponent(id!) + '?' + filters;
  // The balances pager uses the selector options already loaded for this client.
  const projectPage = params.get('projects');
  if (projectPage && /^[1-9]\d{0,4}$/.test(projectPage))
    filters.set('projects', projectPage);
  const { data, reload, status, pending } = useClientRead<Profile>(
    path,
    verified,
    readProfile,
  );
  const [exportError, setExportError] = useState('');
  const exporting = useRef<AbortController | null>(null);
  useEffect(() => () => exporting.current?.abort(), [path, verified]);
  const back = (
    <Link
      to={{ pathname: '/clients', search: state?.search || '' }}
      state={{ previous: state?.previous }}
      className="text-accent"
    >
      ← Back to Clients
    </Link>
  );
  if (!data)
    return (
      <>
        {back}
        <Panel>
          {pending ? (
            <LoadingProfile label="Loading client profile…" />
          ) : (
            status
          )}
        </Panel>
      </>
    );
  const c = data.client;
  const patch = (values: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(values)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true, state });
  };
  const pager = (k: string, total: number) => {
    const n = Number(filters.get(k) || 1);
    if (total <= 25 && n === 1) return null;
    return (
      <div className="actions">
        <Button
          disabled={pending || n <= 1}
          onClick={() => patch({ [k]: String(n - 1) })}
        >
          Previous
        </Button>
        {n} / {Math.ceil(total / 25)}
        <Button
          disabled={pending || n * 25 >= total}
          onClick={() => patch({ [k]: String(n + 1) })}
        >
          Next
        </Button>
      </div>
    );
  };
  const exportPayments = async () => {
    if (exporting.current || pending) return;
    const controller = new AbortController();
    exporting.current = controller;
    setExportError('');
    try {
      const rows = [];
      let n = 1;
      do {
        const result = await studioRequest<{
          items: Pick<
            ClientLedger['payments'][number],
            'date' | 'kind' | 'number' | 'mode' | 'visiblePaise'
          >[];
          revision: number;
          total: number;
        }>(path + '&exportPage=' + n++, undefined, controller.signal);
        if (result.revision !== data.revision)
          throw new Error(
            'Payments changed. Refresh the client before exporting.',
          );
        for (const r of result.items)
          rows.push([r.date, r.kind, r.number, r.mode, r.visiblePaise / 100]);
        if (rows.length >= result.total || !result.items.length) break;
      } while (!controller.signal.aborted);
      if (!controller.signal.aborted)
        csv('payments', [
          ['Date', 'Type', 'Receipt', 'Method', 'Amount'],
          ...rows,
        ]);
    } catch (err) {
      if (!controller.signal.aborted)
        setExportError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      exporting.current = null;
    }
  };
  return (
    <>
      {back}
      <Heading
        eyebrow="Client Record"
        title={c.name}
        actions={
          <>
            <EditContact record={data} reload={reload} />
            <Action to={'/estimates/new?client=' + c.id} primary>
              New Booking for Client
            </Action>
          </>
        }
      />
      <JobLinks clientId={c.id} linked={data.jobs} />
      {pager('jobs', data.jobs.total)}
      {(c.phone || c.couple || c.address) && (
        <p className="quiet">
          {[c.phone, c.couple, c.address].filter(Boolean).join(' · ')}
        </p>
      )}
      {status}
      {exportError && <p role="alert">{exportError}</p>}
      <Billing
        clientId={c.id}
        scoped={{
          client: c,
          ledger: data.account,
          revision: data.revision,
          pending,
          reload,
          pager,
          filters,
          patch,
          exportPayments,
        }}
      />
      <Panel title="Linked Bookings">
        <Rows
          head={['Booking', 'Schedule', 'Balance due']}
          rows={data.bookings.map((b) => [
            <Action to={'/bookings/' + b.id}>
              {b.status} · {b.name ?? 'Booking'}
            </Action>,
            b.dates.map(dateLabel).join(' · '),
            money(b.balancePaise / 100),
          ])}
        />
        {pager('bookings', data.counts.bookings)}
      </Panel>
      <Panel title="Estimate History">
        <Rows
          head={['Estimate', 'Status', 'Total']}
          rows={data.estimates.map((q) => [
            <Action to={'/estimates/' + q.id}>View Estimate</Action>,
            q.accepted ? 'Accepted' : 'Draft',
            money(q.totalPaise / 100),
          ])}
        />
        {pager('estimates', data.counts.estimates)}
      </Panel>
    </>
  );
}
