import { LoadingRows } from '../../../components/ui/loading/LoadingSkeleton';
import { useAccount } from '../../auth/account';
import { hasNativeAccess } from '../../iam/accessRoles';
import { EstimateNavigation } from '../../estimates/components/EstimateNavigation';
import { quotationStateLabels } from '../../estimates/structuredEstimate';
import { ClientPicker, useSalesList } from '../sales';
import { SearchBox } from '../../../components/navigation/FilterBar';
import { Tabs } from '../../../components/ui/controls/Fields';
import {
  Button,
  Input,
  Textarea,
} from '../../../components/ui/controls/Fields';
import { DatePicker, Option, Select } from '../../../components/ui/controls';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Action,
  Chip,
  Dialog,
  DialogActions,
  Field,
  Heading,
  Panel,
  Rows,
} from '../../../components/ui/ui';
import { useStudio } from '../../../store/store';
import { dateLabel, today } from '../../../utils/dates';
import { studioBrand } from '../../../config/studioBrand';
import { money } from '../../../utils/currency';

export function Enquiries() {
  const { data, run, refresh, recordsPending } = useStudio();
  const { session } = useAccount();
  const scoped = session.role === 'custom';
  const grant = session.access?.enquiries;
  const clientAccess = session.access?.clients;
  const canLog =
    !scoped ||
    (grant?.scope === 'all' && grant.create && clientAccess?.scope === 'all');
  const canFollowup = !scoped || (grant?.scope === 'all' && grant.followup);
  const canCreateClient = !scoped || clientAccess?.create === true;
  const canOpenClient = !scoped || hasNativeAccess(session.access, '/clients');
  const navigate = useNavigate();
  const { query, setQuery, filter, setFilter, pager, update } =
    useSalesList('All Enquiries');
  const [params] = useSearchParams();
  const target = params.get('lead');
  const [linkedClient, setLinkedClient] = useState('');
  const [dialog, setDialog] = useState(false);
  const [followupId, setFollowupId] = useState<string>();
  const followup = data.leads.find((lead) => lead.id === followupId);
  const leads = data.leads;
  return (
    <>
      <Heading
        title="Enquiries & Follow-ups"
        eyebrow="Lead Tracking"
        actions={
          <>
            <Button className="btn" onClick={refresh}>
              Refresh enquiries
            </Button>
            {canLog && (
              <Button
                className="btn primary"
                disabled={recordsPending}
                onClick={() => {
                  setLinkedClient('');
                  setDialog(true);
                }}
              >
                + Log Manual Enquiry
              </Button>
            )}
          </>
        }
      />
      <Panel>
        <div className="enquiry-tools">
          <SearchBox
            label="Search enquiries"
            placeholder="Client, phone, or shoot"
            value={query}
            onChange={setQuery}
          />
          <Tabs
            values={[
              'All Enquiries',
              'Website',
              'WhatsApp',
              'Phone',
              'Walk-in',
            ]}
            value={target ? '' : filter}
            onChange={setFilter}
            label="Enquiry source"
          />
        </div>
        <div className="my-2 flex flex-wrap gap-2">
          <Select
            aria-label="Enquiry status"
            value={params.get('status') ?? ''}
            onValueChange={(status) => update({ status })}
          >
            <Option value="">All statuses</Option>
            {['New', 'Follow-up Due', 'Quoted', 'Converted'].map((x) => (
              <Option key={x} value={x}>
                {x}
              </Option>
            ))}
          </Select>
          <Field label="Follow-up date">
            <Input
              type="date"
              value={params.get('followup') ?? ''}
              onChange={(e) => update({ followup: e.target.value })}
            />
          </Field>
        </div>
        {recordsPending ? (
          <LoadingRows
            label="Loading enquiries…"
            columns={['2fr', '1.6fr', '1fr', '1fr', '1fr']}
            pagination
          />
        ) : (
          <Rows
            head={[
              'Client & Source',
              'Requested Shoot',
              'Next Follow-up',
              'Status',
              'Action',
            ]}
            filtered={
              params.has('status') ||
              params.has('followup') ||
              !!target ||
              !!query.trim() ||
              filter !== 'All Enquiries'
            }
            emptyLabel="No enquiries yet."
            rows={leads.map((lead) => {
              const c = data.clients.find((c) => c.id === lead.clientId);
              const q = data.quotes.find((q) => q.id === lead.estimateId);
              const status =
                lead.viewStatus ??
                (q?.bookingId
                  ? 'Converted'
                  : q
                    ? 'Quoted'
                    : lead.followup && lead.followup <= today()
                      ? 'Follow-up Due'
                      : 'New');
              const contact = (
                <>
                  {c?.name}
                  <small className="quiet block">
                    {lead.source}
                    {c?.phone && ' · ' + c.phone}
                  </small>
                </>
              );
              return [
                canOpenClient ? (
                  <Link to={'/clients/' + lead.clientId}>{contact}</Link>
                ) : (
                  <span>{contact}</span>
                ),
                lead.request,
                <div className="grid gap-1">
                  <span
                    className={
                      status !== 'Converted' &&
                      lead.followup &&
                      lead.followup < today()
                        ? 'enquiry-followup-overdue'
                        : undefined
                    }
                  >
                    {dateLabel(lead.followup)}
                  </span>
                  {lead.followupNote && (
                    <small className="quiet">{lead.followupNote}</small>
                  )}
                  {canFollowup && status !== 'Converted' && (
                    <Button
                      type="button"
                      className="justify-self-start text-xs text-accent underline"
                      onClick={() => setFollowupId(lead.id)}
                    >
                      Update Follow-up
                    </Button>
                  )}
                </div>,
                <Chip>{status}</Chip>,
                scoped &&
                status !== 'Converted' &&
                status !== 'Quoted' &&
                grant?.link &&
                hasNativeAccess(session.access, '/estimates/new') ? (
                  <Action
                    to={
                      '/estimates/new?' +
                      new URLSearchParams({
                        client: lead.clientId,
                        lead: lead.id,
                      })
                    }
                  >
                    Create Estimate
                  </Action>
                ) : (
                  !scoped && (
                    <div className="actions">
                      <Action
                        to={
                          q?.bookingId
                            ? '/bookings/' + q.bookingId
                            : q
                              ? '/estimates/' + q.id
                              : '/estimates/new?client=' +
                                lead.clientId +
                                '&lead=' +
                                lead.id
                        }
                      >
                        {q?.bookingId
                          ? 'Open Booking'
                          : q
                            ? 'View Estimate'
                            : 'Create Estimate'}
                      </Action>
                      {q?.bookingId && (
                        <Action to={'/estimates/' + q.id}>View Estimate</Action>
                      )}
                    </div>
                  )
                ),
              ];
            })}
          />
        )}
        {pager}
      </Panel>
      {canFollowup && followup && (
        <Dialog
          title="Update Follow-up"
          onClose={() => setFollowupId(undefined)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              const result = await run({
                type: 'lead.followup',
                id: followup.id,
                followup: String(values.get('date')),
                note: String(values.get('note')),
              });
              if (!result) return;
              setFollowupId(undefined);
            }}
          >
            <Field label="Next follow-up date">
              <DatePicker
                name="date"

                defaultValue={followup.followup}
                required
              />
            </Field>
            <Field label="Follow-up note">
              <Textarea name="note" defaultValue={followup.followupNote} />
            </Field>
            <DialogActions>
              <Button className="btn primary">Save Follow-up</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {canLog && dialog && (
        <Dialog
          size="default"
          title="Log Manual Enquiry"
          onClose={() => setDialog(false)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(
                e.currentTarget,
                (e.nativeEvent as SubmitEvent).submitter,
              );
              const clientId = String(f.get('clientId') || '') || undefined;
              if (!clientId && !canCreateClient) return;
              const result = await run({
                type: 'lead.create',
                clientId,
                client: clientId
                  ? undefined
                  : {
                      name: String(f.get('name')),
                      phone: String(f.get('phone')),
                      couple: '',
                      address: String(f.get('city')),
                    },
                source: String(f.get('source')),
                request: String(f.get('request')),
                city: String(f.get('city') ?? ''),
                followup: String(f.get('date')),
              });
              if (!result) return;
              setDialog(false);
              if (f.get('convert'))
                navigate(
                  '/estimates/new?client=' +
                    result.clientId +
                    '&lead=' +
                    result.id,
                );
            }}
          >
            <Field label="Existing client">
              <ClientPicker
                name="clientId"
                label="Existing client"
                value={linkedClient}
                empty={
                  canCreateClient ? 'Create new client' : 'Choose a client'
                }
                required={!canCreateClient}
                onChange={(item) => setLinkedClient(item?.id || '')}
              />
            </Field>
            {!linkedClient && canCreateClient && (
              <Field label="Client name">
                <Input name="name" required />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              {!linkedClient && (
                <>
                  <Field label="Mobile number">
                    <Input type="tel" name="phone" required />
                  </Field>
                  <Field label="City">
                    <Input name="city" />
                  </Field>
                </>
              )}
              <Field label="Enquiry source">
                <Select name="source">
                  <Option>WhatsApp</Option>
                  <Option>Phone</Option>
                  <Option>Walk-in</Option>
                </Select>
              </Field>
              <Field label="Next follow-up date">
                <DatePicker name="date" required />
              </Field>
            </div>
            <Field label="Requested shoot">
              <Textarea name="request" required />
            </Field>
            <DialogActions>
              <Button className="btn" type="submit">
                Save Enquiry
              </Button>
              {!scoped && (
                <Button className="btn primary" name="convert" value="yes">
                  Save &amp; Create Estimate
                </Button>
              )}
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}

export function Bookings() {
  const { data, role, recordsPending } = useStudio();
  const scoped = role === 'custom';
  const { session } = useAccount();
  const { query, setQuery, pager } = useSalesList('');
  const bookings = data.bookingRows ?? [];
  return (
    <>
      <Heading
        title="Bookings"
        eyebrow={studioBrand.name + ' · Bookings'}
        actions={
          !scoped && (
            <Action to="/estimates/new" primary>
              New Estimate
            </Action>
          )
        }
      />
      <Panel>
        <SearchBox
          label="Search records"
          placeholder="Client, event or document number"
          value={query}
          onChange={setQuery}
        />
        {recordsPending ? (
          <LoadingRows
            label="Loading bookings…"
            columns={
              scoped ? ['2fr', '1fr', '1fr'] : ['2fr', '1fr', '1fr', '1fr']
            }
            pagination
          />
        ) : (
          (bookings.length > 0 || query) && (
            <Rows
              head={[
                'Client & Document',
                'Next Event Date',
                'Status',
                ...(!scoped ? ['Amount / Balance Due'] : []),
              ]}
              filtered={!!query.trim()}
              emptyLabel="No bookings yet."
              rows={bookings.map((b) => [
                scoped &&
                !hasNativeAccess(session.access, '/bookings/' + b.id) ? (
                  <strong>{b.name || 'Booking ' + b.id.slice(0, 8)}</strong>
                ) : (
                  <Link
                    className="font-semibold hover:underline"
                    to={'/bookings/' + b.id}
                  >
                    {b.name || 'Booking ' + b.id.slice(0, 8)}
                    <small className="quiet block">{b.number}</small>
                  </Link>
                ),
                dateLabel(b.date ?? ''),
                <Chip>{b.status}</Chip>,
                ...(!scoped && b.duePaise !== undefined
                  ? [money(b.duePaise / 100) + ' due']
                  : []),
              ])}
            />
          )
        )}
        {pager}
        {!recordsPending && !bookings.length && !query && (
          <div className="py-6 text-center">
            <h2>No bookings yet</h2>
            {!scoped && (
              <>
                <p className="quiet mb-4">
                  Prepare an estimate for an upcoming shoot.
                </p>
                <Action to="/estimates">Open Estimates</Action>
              </>
            )}
          </div>
        )}
      </Panel>
    </>
  );
}

export function Estimates() {
  const { data, role, recordsPending } = useStudio();
  const scoped = role === 'custom';
  const { session } = useAccount();
  const { query, setQuery, filter, setFilter, pager } =
    useSalesList('All Estimates');
  const rows = (data.estimateRows ?? []).map((x) => [
    scoped &&
    !hasNativeAccess(
      session.access,
      '/estimates/' + (x.structured ? 'structured/' : '') + x.id,
    ) ? (
      <strong>{x.number}</strong>
    ) : (
      <Link
        className="font-semibold hover:underline"
        to={'/estimates/' + (x.structured ? 'structured/' : '') + x.id}
      >
        {x.number}
      </Link>
    ),
    x.name,
    dateLabel(x.date),
    ...(!scoped && x.totalPaise !== undefined
      ? [money(x.totalPaise / 100)]
      : []),
    x.bookingId ? (
      <Link className="text-accent" to={'/bookings/' + x.bookingId}>
        Open booking
      </Link>
    ) : (
      <Chip>
        {x.structured ? (quotationStateLabels[x.status] ?? 'Draft') : x.status}
      </Chip>
    ),
  ]);
  return (
    <>
      <Heading
        title="Estimates"
        actions={
          (!scoped ||
            hasNativeAccess(session.access, '/estimates/new') ||
            hasNativeAccess(session.access, '/estimates/structured/new')) && (
            <div className="flex flex-wrap gap-2">
              {(!scoped ||
                hasNativeAccess(session.access, '/estimates/new')) && (
                <Action to="/estimates/new" primary>
                  New Estimate
                </Action>
              )}
              {((!scoped && data.structuredEnabled) ||
                (scoped &&
                  hasNativeAccess(
                    session.access,
                    '/estimates/structured/new',
                  ))) && (
                <Action to="/estimates/structured/new">
                  Detailed Proposal
                </Action>
              )}
            </div>
          )
        }
      />
      {(role === 'owner' || role === 'manager') && <EstimateNavigation />}
      <Panel>
        <SearchBox
          label="Search estimates"
          placeholder="Client or estimate number"
          value={query}
          onChange={setQuery}
        />
        <Tabs
          values={['All Estimates', 'Drafts', 'Accepted']}
          value={filter}
          onChange={setFilter}
          label="Estimate status"
        />
        {recordsPending ? (
          <LoadingRows
            label="Loading estimates…"
            columns={
              scoped
                ? ['2fr', '1.5fr', '1fr', '1fr']
                : ['2fr', '1.5fr', '1fr', '1fr', '1fr']
            }
            pagination
          />
        ) : (
          <Rows
            head={[
              'Estimate',
              'Client',
              'Date',
              ...(!scoped ? ['Amount'] : []),
              'Status',
            ]}
            filtered={!!query.trim() || filter !== 'All Estimates'}
            emptyLabel="No estimates yet."
            rows={rows}
          />
        )}
        {pager}
      </Panel>
    </>
  );
}
