import { hasNativeAccess } from '../../iam/accessRoles';
import { useAccount } from '../../auth/account';
import { DefaultsSummary, useEstimateDefaults } from '../components/EstimateStandard';
import { useQuery } from '../../../hooks/useQuery';
import { StructuredEstimates } from './StructuredEstimates';
import './estimate-editor.css';
import { CrewSummary } from '../../bookings/components/EventCrew';
import { crewTotal } from '../../bookings/crew';
import { Button, Checkbox, Textarea } from '../../../components/ui/controls/Fields';
import WorkspaceIcon, { iconForLabel } from '../../../components/ui/WorkspaceIcon';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Action, Dialog, DialogActions, Field, Heading, Metric, Missing, Panel, Rows } from '../../../components/ui/ui';
import { useStudio } from '../../../store/store';
import { estimateNumber, estimatePaymentTriggers, type Shoot } from '../../../types/model';
import { nextDay, scheduleLabel } from '../../calendar/eventSchedule';
import { money, toPaise } from '../../../utils/currency';
import { quoteTotal } from '../../finance/workspaceMoney';
import { EstimateForm, DraftEstimatePreview } from '../components/EstimateForm';

export function EstimateEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { data, run } = useStudio();
  const navigate = useNavigate();
  const quote = data.quotes.find((q) => q.id === id);
  const lead = data.leads.find((item) => item.id === params.get('lead'));
  const clientId =
    quote?.clientId ?? lead?.clientId ?? params.get('client') ?? undefined;
  if (quote?.format === 'structured') return <StructuredEstimates />;
  if (id && !quote) return <Missing label="Estimate not found" />;
  if (quote?.bookingId)
    return <Missing label="An accepted estimate is locked" />;
  return (
    <EstimateForm
      key={id ? id + params.toString() : params.toString()}
      quote={quote}
      lead={lead}
      client={data.clients.find((c) => c.id === clientId)}
      clientId={clientId}
      onSave={async (client, v, selectedId) => {
        const result = await run({
          type: 'quote.save',
          id: quote?.id,
          clientId: clientId ?? selectedId,
          leadId: params.get('lead') ?? undefined,
          ...(quote && { baseVersion: v.number - 1 }),
          client,
          version: v,
        });
        if (result?.id) {
          navigate('/estimates/' + result.id);
          return true;
        }
        return false;
      }}
    />
  );
}

export type EventEdit = { item: Shoot; insertAt?: number; multiDay: boolean };

export function EstimateDetails() {
  const { notify, session } = useAccount();
  const scoped = session.role === 'custom';
  const grant = session.access?.estimates;
  const { id } = useParams();
  const { data, run, saving, error, clearError, role } = useStudio();
  const navigate = useNavigate();
  const q = data.quotes.find((q) => q.id === id);
  const [params, setParams] = useSearchParams();
  const selected = Number(params.get('version')) || undefined;
  const setSelected = (n: number) => {
    const next = new URLSearchParams(params);
    next.set('version', String(n));
    setParams(next);
  };
  const [draftPreview, setDraftPreview] = useState(false);
  const canUseDefaults =
    !scoped ||
    (grant?.scope === 'all' && !!(grant.create || grant.revise || grant.issue));
  const defaults = useEstimateDefaults(
    undefined,
    canUseDefaults && q?.format !== 'structured',
  );
  const [confirm, setConfirm] = useState(false);
  const [acceptanceConfirmed, setAcceptanceConfirmed] = useState(false);
  const [advancePayments, setAdvancePayments] = useState<string[]>([]);
  const [advanceException, setAdvanceException] = useState('');
  const lead = data.leads.find((item) => item.estimateId === id);
  const c = data.clients.find((c) => c.id === q?.clientId);
  const v =
    q?.versions.find((v) => v.number === (selected ?? q.accepted)) ??
    q?.versions.at(-1);
  const confirmingBooking =
    q?.accepted !== undefined && q.accepted === v?.number && !q.bookingId;
  const credit = useQuery<{
    payments: {
      id: string;
      client: string;
      number?: string;
      available: number;
    }[];
  }>(
    !scoped && confirm && confirmingBooking && c
      ? 'clients/' + encodeURIComponent(c.id) + '?credits=1'
      : '',
  );
  if (q?.format === 'structured') return <StructuredEstimates />;
  if (!q || !c || !v) return <Missing label="Estimate not found" />;
  const issued = data.documents.find(
    (doc) =>
      doc.kind === 'Estimate / Quotation' &&
      doc.estimateId === q.id &&
      doc.note.startsWith('Version ' + v.number + ' ·'),
  );
  const issuedEvents = issued?.events ?? [];
  const crewEvents = issuedEvents.filter(
    (event) => event.crewRequirements?.length,
  );
  const incomplete = issuedEvents.filter((item) => !nextDay(item.date));
  const paymentSchedule = issued?.paymentSchedule;
  const advanceDue = (paymentSchedule ?? []).reduce(
    (sum, m) =>
      sum +
      (m.paymentTrigger === 'booking' || m.paymentTrigger === 'acceptance'
        ? toPaise(m.amount)
        : 0),
    0,
  );
  const receipts =
    credit.data?.payments.filter(
      (p) => p.client === q.clientId && p.available > 0,
    ) ?? [];
  const selectedCredit = receipts
    .filter((p) => advancePayments.includes(p.id))
    .reduce((sum, p) => sum + p.available, 0);
  async function issue() {
    if (!q || !v) return;
    const result = await run({
      type: 'quote.issue',
      separateBookingConfirmation: true,
      id: q.id,
      version: v.number,
    });
    if (result?.id && !scoped) navigate('/documents/' + result.id);
  }
  return (
    <>
      <div className="actions">
        <Link to="/estimates" className="text-accent">
          Back to Estimates
        </Link>
        {lead && (
          <Link to={'/enquiries?lead=' + lead.id} className="text-accent">
            View Enquiry
          </Link>
        )}
      </div>
      <Heading
        title={estimateNumber(data, q)}
        eyebrow={
          (q.accepted === v.number
            ? q.bookingId
              ? 'Booking confirmed'
              : 'Client accepted'
            : issued
              ? 'Issued'
              : 'Draft') +
          ' · Version ' +
          v.number
        }
        actions={
          <>
            {(!scoped || !issued) && (
              <Button
                className="btn"
                onClick={() =>
                  issued
                    ? navigate('/documents/' + issued.id)
                    : setDraftPreview(true)
                }
              >
                {issued ? 'View Issued Estimate' : 'Preview Estimate'}
              </Button>
            )}
            {!issued && (!scoped || grant?.issue) && (
              <Button
                className="btn"
                disabled={
                  saving || !defaults.data || defaults.data.missing.length > 0
                }
                onClick={() => void issue()}
              >
                Issue Estimate
              </Button>
            )}
            {q.bookingId ? (
              (!scoped ||
                hasNativeAccess(
                  session.access,
                  '/bookings/' + q.bookingId,
                )) && (
                <Action to={'/bookings/' + q.bookingId} primary>
                  Open Booking
                </Action>
              )
            ) : (
              <>
                {(!scoped ||
                  hasNativeAccess(
                    session.access,
                    '/estimates/' + q.id + '/edit',
                  )) && (
                  <Action to={'/estimates/' + q.id + '/edit'}>
                    Create Revision
                  </Action>
                )}
                {issued &&
                  (!scoped ||
                    (confirmingBooking
                      ? session.access?.bookings?.convert
                      : grant?.accept)) && (
                    <Button
                      className="btn primary"
                      onClick={() => {
                        clearError();
                        setAcceptanceConfirmed(false);
                        setAdvancePayments([]);
                        setAdvanceException('');
                        setConfirm(true);
                      }}
                    >
                      {confirmingBooking
                        ? 'Confirm Booking'
                        : 'Record Client Acceptance'}
                    </Button>
                  )}
              </>
            )}
          </>
        }
      />
      {!issued && canUseDefaults && (
        <DefaultsSummary initial={defaults.data} status={defaults} />
      )}
      {draftPreview && (
        <DraftEstimatePreview
          client={c}
          version={v}
          close={() => setDraftPreview(false)}
        />
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="stack">
          <Panel title={c.name || 'Estimate scope'}>
            {(c.phone || c.couple || c.address) && (
              <p>
                {[c.phone, c.couple, c.address].filter(Boolean).join(' · ')}
              </p>
            )}
            <Rows
              head={['Function', 'Schedule', 'Venue', 'Coverage']}
              rows={v.events.map((e) => [
                e.name,
                scheduleLabel(e),
                e.venue || 'TBC',
                e.coverage.join(', '),
              ])}
            />
            <CrewSummary events={v.events} />
          </Panel>
          <Panel title="Deliverables">
            <ul className="list-inside list-disc">
              {v.deliverables.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
            <p className="quiet whitespace-pre-wrap">{v.terms}</p>
          </Panel>
        </div>
        <Panel title="Version History">
          {q.versions
            .slice()
            .reverse()
            .map((version) => (
              <Button
                className={
                  'btn ' + (v.number === version.number ? 'primary' : '')
                }
                key={version.number}
                onClick={() => setSelected(version.number)}
              >
                V{version.number} · {money(quoteTotal(version))}
                {crewTotal(version.events) > 0
                  ? ' · ' + crewTotal(version.events) + ' crew slots'
                  : ''}
                {q.accepted === version.number ? ' · Accepted' : ''}
              </Button>
            ))}
          {v.change && <p>{v.change}</p>}
          <Metric title="Total Estimate" value={money(quoteTotal(v))} />
        </Panel>
      </div>
      {confirm && issued && (
        <Dialog
          size="wide"
          title={
            confirmingBooking ? 'Confirm Booking' : 'Record Client Acceptance'
          }
          subtitle={[estimateNumber(data, q), 'Version ' + v.number, c?.name]
            .filter(Boolean)
            .join(' · ')}
          onClose={() => setConfirm(false)}
        >
          <div className="booking-confirm-summary">
            <p className="mb-3 text-sm text-muted">
              {confirmingBooking
                ? 'Confirm this booking using the agreed schedule. You can apply payments already recorded as client credit.'
                : 'Record the client’s acceptance of this issued revision. Booking confirmation and payment collection are separate actions.'}
            </p>
            <div className="booking-confirm-metrics">
              <div>
                <span className="booking-confirm-metric-label">
                  <span className="booking-confirm-inline-icon">
                    <WorkspaceIcon name="wallet" className="h-4 w-4" />
                  </span>
                  Booking amount
                </span>
                <strong>{money(issued.total)}</strong>
              </div>
              <div>
                <span className="booking-confirm-metric-label">
                  <span className="booking-confirm-inline-icon">
                    <WorkspaceIcon name="clients" className="h-4 w-4" />
                  </span>
                  Required crew
                </span>
                <strong>{crewTotal(issuedEvents)} slots</strong>
              </div>
            </div>
          </div>
          {crewEvents.length > 0 && (
            <section
              className="booking-confirm-crew"
              aria-label="Required crew"
            >
              <h3 className="studio-icon-heading">
                <WorkspaceIcon
                  name="clients"
                  className="h-[18px] w-[18px] text-muted"
                />
                Crew Requirements
              </h3>
              {crewEvents.map((event, index) => (
                <div className="booking-confirm-event" key={event.id}>
                  <h4>
                    {event.name.trim() || 'Event ' + (index + 1)}
                    {crewEvents.length > 1 && (
                      <span>{crewTotal([event])} required</span>
                    )}
                  </h4>
                  <ul>
                    {event.crewRequirements?.map((row, rowIndex) => (
                      <li key={row.code + '-' + rowIndex}>
                        <span className="booking-confirm-role">
                          <WorkspaceIcon
                            name={iconForLabel(row.label) ?? 'team'}
                            className="h-4 w-4 shrink-0 text-muted"
                          />
                          {row.label.trim() || 'Custom crew role'}
                        </span>
                        <strong>× {row.quantity}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="booking-confirm-helper">
                Crew vacancies will be created automatically.
              </p>
            </section>
          )}
          <section className="booking-confirm-milestones">
            <h3 className="studio-icon-heading">
              <WorkspaceIcon
                name="creditCard"
                className="h-[18px] w-[18px] text-muted"
              />
              Payment Milestones
            </h3>
            {paymentSchedule?.length ? (
              <ul className="divide-y divide-line rounded-md border border-line">
                {paymentSchedule.map((milestone) => (
                  <li className="booking-confirm-milestone" key={milestone.id}>
                    <span>
                      {milestone.label}
                      {milestone.paymentTrigger && (
                        <small className="block text-xs text-muted">
                          {estimatePaymentTriggers[milestone.paymentTrigger]}
                        </small>
                      )}
                    </span>
                    <span className="text-right text-muted">
                      {milestone.percentage === undefined
                        ? '—'
                        : `${milestone.percentage}%`}
                    </span>
                    <strong className="text-right tabular-nums">
                      {money(milestone.amount)}
                    </strong>
                  </li>
                ))}
              </ul>
            ) : paymentSchedule ? (
              <p className="text-sm text-muted">
                No payments are due on this revision.
              </p>
            ) : (
              <div className="grid justify-items-start gap-2 rounded-md border border-line p-3 text-sm">
                <p role="alert">
                  This issued revision predates saved payment schedules. Review
                  the agreed terms and issue a new revision for the client to
                  accept.
                </p>
                <Action
                  to={'/estimates/' + q.id + '/edit?reconcile=' + v.number}
                >
                  Reconcile in a new revision
                </Action>
              </div>
            )}
          </section>
          {incomplete.length > 0 && (
            <p role="alert" className="mb-4 text-danger">
              Add an event date for{' '}
              {incomplete.map((item) => item.name).join(', ')} in a revision
              before confirming the booking.
            </p>
          )}
          {error && (
            <p className="mb-4 text-danger" role="alert">
              {error}
            </p>
          )}
          {confirmingBooking && (
            <div className="stack my-4 border-t border-line pt-3">
              <strong>
                Expected by confirmation · {money(advanceDue / 100)}
              </strong>
              {!scoped && credit.loading ? (
                <p role="status">Loading client credit…</p>
              ) : !scoped && credit.error ? (
                <p role="alert">
                  {credit.error} <Button onClick={credit.reload}>Retry</Button>
                </p>
              ) : (
                receipts.map((p) => (
                  <label className="flex gap-2 text-sm" key={p.id}>
                    <Checkbox
                      checked={advancePayments.includes(p.id)}
                      onChange={(e) =>
                        setAdvancePayments(
                          e.target.checked
                            ? [...advancePayments, p.id]
                            : advancePayments.filter((id) => id !== p.id),
                        )
                      }
                    />
                    Apply {p.number || 'receipt'} · {money(p.available / 100)}
                  </label>
                ))
              )}
              {!scoped &&
                !credit.loading &&
                !credit.error &&
                !receipts.length && (
                  <Action to={'/payments?new=1&client=' + q.clientId}>
                    Record payment
                  </Action>
                )}
              {selectedCredit < advanceDue &&
                (role === 'owner' ? (
                  <Field label="Owner exception for advance shortfall">
                    <Textarea
                      rows={2}
                      maxLength={280}
                      value={advanceException}
                      onChange={(e) => setAdvanceException(e.target.value)}
                    />
                  </Field>
                ) : (
                  <p className="text-sm text-muted">
                    An owner must approve any advance shortfall.
                  </p>
                ))}
            </div>
          )}
          {!confirmingBooking && (
            <label className="my-4 flex items-start gap-2 text-sm">
              <Checkbox
                disabled={!paymentSchedule || saving}
                checked={acceptanceConfirmed}
                onChange={(e) => setAcceptanceConfirmed(e.target.checked)}
              />
              I confirmed that the client accepted this issued revision.
            </label>
          )}
          <DialogActions>
            <Button
              className="btn primary"
              disabled={
                (confirmingBooking
                  ? (!scoped && (credit.loading || !!credit.error)) ||
                    (selectedCredit < advanceDue &&
                      (role !== 'owner' || !advanceException.trim()))
                  : !acceptanceConfirmed) ||
                saving ||
                (confirmingBooking && incomplete.length > 0) ||
                !paymentSchedule
              }
              onClick={async () => {
                const result = await run({
                  type: 'quote.accept',
                  id: q.id,
                  version: v.number,
                  clientAccepted: true,
                  ...(confirmingBooking
                    ? scoped
                      ? {}
                      : { advancePayments, advanceException }
                    : { recordOnly: true }),
                });
                if (result?.id) {
                  setConfirm(false);
                  notify({
                    kind: 'success',
                    text: confirmingBooking
                      ? 'Booking confirmed.'
                      : 'Client acceptance recorded.',
                  });
                  if (confirmingBooking) navigate('/bookings/' + result.id);
                }
              }}
            >
              <WorkspaceIcon name="check" className="h-4 w-4" />
              {saving
                ? 'Saving…'
                : confirmingBooking
                  ? 'Confirm Booking'
                  : 'Record Client Acceptance'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
