import { useAccount } from '../../auth/account';
import { useConfirmation } from '../../../app/providers/confirmation';
import { BookingOperations } from './BookingOperations';
import { ProjectProfit } from '../../reports/pages/Reports';
import TeamPayments from '../../team-payments/pages/TeamPayments';
import { Staffing } from '../../assignments/components/Staffing';
import { Crew } from '../../assignments/components/AssignmentCrew';
import { businessDay } from '../../../utils/businessDay';
import { useQuery } from '../../../hooks/useQuery';
import { crewText, type Assignment } from '../../workspace/work';
import { JobLinks } from '../../editing/components/JobLinks';
import { Tabs } from '../../../components/ui/controls/Fields';
import { Button } from '../../../components/ui/controls/Fields';
import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  Action,
  Heading,
  Metric,
  Missing,
  Panel,
  Rows,
  StatusBadge,
} from '../../../components/ui/ui';
import { Billing } from '../../finance/pages/Billing';
import { splits } from '../../finance/workspaceMoney';
import { estimatePaymentTriggers } from '../../../types/model';
import { toPaise } from '../../../utils/currency';
import { useStudio } from '../../../store/store';
import {
  compareSchedules,
  scheduleDateLabel,
  scheduleLabel,
  scheduleTimeLabel,
} from '../../calendar/eventSchedule';
import { dateLabel } from '../../../utils/dates';
import {
  expensesFor,
  expensesPaid,
  netReceived,
  onMilestone,
  outstanding,
} from '../../finance/workspaceMoney';
import { money } from '../../../utils/currency';
import { ScopedBookingDetails } from './ScopedBookingDetails';
import { ChangeDialog } from '../components/ChangeDialog';

export type Change = 'Reschedule' | 'Revise Coverage' | 'Cancel Booking';

export default function BookingDetails() {
  const { role } = useStudio();
  return role === 'custom' ? <ScopedBookingDetails /> : <FullBookingDetails />;
}

function FullBookingDetails() {
  const confirm = useConfirmation();
  const { notify } = useAccount();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, run, role } = useStudio();
  const nav = useNavigate();
  const booking = data.bookings.find((b) => b.id === id);
  const client = data.clients.find((c) => c.id === booking?.clientId);
  const [pay, setPay] = useState(params.has('payment'));
  const [change, setChange] = useState<Change>();
  const [timing, setTiming] = useState(false);
  const tab = params.get('tab') ?? 'overview';
  const roster = useQuery<{ items: Assignment[] }>(
    tab === 'overview' || tab === 'crew'
      ? 'assignments/project/' + id + '?tab=' + tab
      : '',
  );
  if (!booking || !client) return <Missing label="Booking not found" />;
  const b = booking;
  const scheduledEvents = [...b.events].sort(compareSchedules);
  const currentDay = businessDay();
  const nextEvent = scheduledEvents.find(
    (event) => event.date && (event.endDate || event.date) >= currentDay,
  );
  const lead = data.leads.find((item) => item.estimateId === b.estimateId);
  const order = data.documents.find((d) => d.id === b.orderId);
  const received = netReceived(data, b.id);
  const progress = b.total
    ? Math.min(100, Math.floor((toPaise(received) * 100) / toPaise(b.total)))
    : 100;
  const timings =
    data.finance?.filter((e) => e.type === 'timing' && e.project === b.id) ??
    [];
  const payments = data.payments.flatMap((p) => {
    const lines = splits(p).filter((s) => s.project === b.id);
    return lines.length
      ? [{ ...p, applied: lines.reduce((sum, s) => sum + s.paise, 0) / 100 }]
      : [];
  });
  const expenses = data.expenses.filter((e) => e.bookingId === id);
  const bill = data.documents
    .filter((d) => d.bookingId === b.id && d.kind === 'Final Bill')
    .at(-1);
  const currentBill =
    bill && !data.finance?.some((e) => e.type === 'void' && e.doc === bill.id)
      ? bill
      : undefined;
  async function issueBill() {
    const result = await run({ type: 'bill.issue', id: b.id });
    if (result?.id) nav('/documents/' + result.id);
  }
  return (
    <>
      <div className="actions">
        <Link to="/bookings" className="text-accent">
          Back to Bookings
        </Link>
        <Link
          to={
            (b.acceptedOn ? '/estimates/structured/' : '/estimates/') +
            b.estimateId
          }
          className="text-accent"
        >
          View Estimate
        </Link>
        {lead && (
          <Link to={'/enquiries?lead=' + lead.id} className="text-accent">
            View Enquiry
          </Link>
        )}
      </div>
      <Heading
        title={client.name}
        eyebrow={b.status + ' Booking' + (order ? ' · ' + order.number : '')}
      />
      <p>
        {[
          client.couple !== client.name ? client.couple : '',
          client.phone,
          'Package: ' + money(b.total),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric
          title="Booking status"
          value={<StatusBadge>{b.status}</StatusBadge>}
          detail={order?.number}
        />
        <Metric
          title="Next event"
          value={nextEvent ? scheduleDateLabel(nextEvent) : 'No upcoming event'}
          detail={
            nextEvent &&
            [nextEvent.name, scheduleTimeLabel(nextEvent)]
              .filter(Boolean)
              .join(' · ')
          }
        />
        <Metric
          title={
            b.status === 'Cancelled'
              ? 'Unsettled balance'
              : 'Balance to collect'
          }
          value={money(outstanding(data, b))}
          detail={'Received ' + money(netReceived(data, b.id))}
        />
      </div>
      <div className="actions">
        {!b.acceptedOn &&
          b.status === 'Confirmed' &&
          (['Reschedule', 'Revise Coverage', 'Cancel Booking'] as const).map(
            (item) => (
              <Button
                key={item}
                className="btn"
                destructive={item === 'Cancel Booking'}
                onClick={() => setChange(item)}
              >
                {item}
              </Button>
            ),
          )}
        <Button
          className={outstanding(data, b) > 0 ? 'btn primary' : 'btn'}
          onClick={() => setPay(true)}
        >
          Record Payment
        </Button>
        <Action
          to={'/documents/' + b.orderId}
          primary={outstanding(data, b) === 0}
        >
          View Order Form
        </Action>
        {currentBill ? (
          <Action to={'/documents/' + currentBill.id}>View Final Bill</Action>
        ) : (
          <Button className="btn" onClick={issueBill}>
            Issue Final Bill
          </Button>
        )}
      </div>
      <Tabs
        values={[
          ['overview', 'Overview & Schedule'],
          ['crew', 'Crew'],
          ['delivery', 'Editing & Delivery'],
          ['payments', 'Payments & Schedule'],
          ...(role === 'owner' ? [['costs', 'Team costs'] as const] : []),
          ['activity', 'Activity & Documents'],
        ]}
        value={tab}
        onChange={(key) => setParams({ tab: key })}
        label="Booking sections"
        className="booking-tabs border-b border-line pb-3"
      />
      {tab === 'costs' && role === 'owner' && (
        <TeamPayments project={b.id}>
          <ProjectProfit id={b.id} />
        </TeamPayments>
      )}
      {(tab === 'overview' || tab === 'crew') && (
        <Staffing
          booking={b}
          items={roster.loading ? undefined : roster.data?.items}
          error={roster.error}
        />
      )}
      {tab === 'crew' && (
        <Crew
          changed={roster.reload}
          scope={{ projectId: b.id }}
          allow={b.status === 'Confirmed'}
        />
      )}
      {tab === 'overview' && (
        <>
          {b.acceptedOn && (
            <BookingOperations
              quoteId={b.estimateId}
              version={b.version}
              changed={roster.reload}
            />
          )}
          <Panel
            title="Event Schedule & Crew"
            action={<Action to="/calendar">Open Calendar</Action>}
          >
            <Rows
              head={['Function', 'Schedule', 'Venue', 'Crew']}
              rows={scheduledEvents.map((e) => [
                <Link to={'/calendar/' + encodeURIComponent(e.id)}>
                  {e.name}
                </Link>,
                scheduleLabel(e),
                e.venue,
                roster.error ||
                  (!roster.data ? 'Checking…' : crewText(roster.data.items, e)),
              ])}
            />
          </Panel>
          <Panel
            title="Linked Expenses & Vendor Payables"
            action={<Action to={'/expenses?booking=' + id}>Add Expense</Action>}
          >
            <Rows
              head={['Vendor', 'Total', 'Paid', 'Payable']}
              rows={expenses.map((e) => [
                e.vendor,
                money(e.total),
                money(expensesPaid(e)),
                money(e.total - expensesPaid(e)),
              ])}
            />
            <div className="grid grid-cols-2 gap-3">
              <Metric
                title="Direct Expenses"
                value={money(expensesFor(data, b.id))}
              />
              <Metric
                title="Revenue less vendor expenses"
                value={money(b.total - expensesFor(data, b.id))}
              />
            </div>
          </Panel>
        </>
      )}
      {tab === 'delivery' && (
        <Panel title="Editing & Delivery">
          <JobLinks bookingId={b.id} />
          {b.status === 'Confirmed' &&
            b.deliverables.length > 0 &&
            b.deliverables.every((d) => d.stage === 'Delivered') && (
              <Button
                className="btn"
                onClick={() =>
                  confirm({
                    title: 'Mark booking complete?',
                    description:
                      'All deliverables are marked delivered. This action changes the booking status to Completed.',
                    confirmLabel: 'Complete booking',
                    busyLabel: 'Completing booking…',
                    icon: 'check',
                    details: [
                      { label: 'Client', value: client.name },
                      { label: 'Deliverables', value: b.deliverables.length },
                    ],
                    onConfirm: async () => {
                      if (await run({ type: 'booking.complete', id: b.id }))
                        notify({ kind: 'success', text: 'Booking completed.' });
                      else
                        throw new Error(
                          'The booking could not be completed. Check the booking status and try again.',
                        );
                    },
                  })
                }
              >
                Mark Booking Completed
              </Button>
            )}
        </Panel>
      )}
      {tab === 'payments' && (
        <>
          <Panel title="Payment progress">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['Booking total', money(b.total)],
                  ['Received', money(received)],
                  ['Remaining', money(Math.max(0, outstanding(data, b)))],
                  ['Paid', progress + '%'],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-muted">{label}</p>
                  <strong className="tabular-nums">{value}</strong>
                </div>
              ))}
            </div>
            <progress
              aria-label="Payment progress"
              className="quotation-setup-progress my-3 w-full"
              value={progress}
              max={100}
            />
            {b.milestones.map((m) => {
              const applied = onMilestone(data, b.id, m.id);
              const left = Math.max(0, toPaise(m.amount) - toPaise(applied));
              const exception = timings
                .slice()
                .reverse()
                .find((e) => e.source === m.id);
              return (
                <div
                  className="grid items-center gap-2 border-t border-line py-3 lg:grid-cols-2"
                  key={m.id}
                >
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <strong>{m.label}</strong>
                      <span
                        className={
                          'text-xs ' +
                          (!left
                            ? 'text-success'
                            : applied
                              ? 'text-accent'
                              : 'text-muted')
                        }
                      >
                        {!left
                          ? 'Paid'
                          : applied
                            ? 'Partially paid'
                            : 'Pending'}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      {[
                        m.percentage != null ? m.percentage + '%' : m.basis,
                        m.paymentTrigger &&
                          estimatePaymentTriggers[m.paymentTrigger],
                        m.due,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {exception?.due && (
                      <p className="text-xs text-accent">
                        Approved date · {dateLabel(exception.due)}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-sm tabular-nums [overflow-wrap:anywhere]">
                    {(
                      [
                        ['Expected', m.amount],
                        ['Received', applied],
                        ['Remaining', left / 100],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label}>
                        <p className="text-xs text-muted">{label}</p>
                        {money(value)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {role === 'owner' &&
              b.status === 'Confirmed' &&
              outstanding(data, b) > 0 && (
                <Button className="btn" onClick={() => setTiming(true)}>
                  Approve timing exception
                </Button>
              )}
            {!!timings.length && (
              <details className="mt-2 text-sm">
                <summary>Timing history</summary>
                {timings.map((e, i) => (
                  <p className="py-1" key={i}>
                    {b.milestones.find((m) => m.id === e.source)?.label} ·{' '}
                    {e.due} · {e.reason} · {e.actor} ·{' '}
                    {new Date(e.at).toLocaleString('en-IN')}
                  </p>
                ))}
              </details>
            )}
          </Panel>
          <Panel title="Payments & Receipts">
            <Rows
              head={['Date', 'Type', 'Transaction', 'Applied here', 'Receipt']}
              rows={payments.map((p) => [
                dateLabel(p.date),
                p.kind,
                money(p.amount),
                money(p.applied),
                <Action to={'/documents/' + p.receiptId}>View Receipt</Action>,
              ])}
            />
          </Panel>
        </>
      )}
      {tab === 'activity' && (
        <Panel title="Activity & Documents" tone="slate" icon="estimate">
          <ul className="list-inside list-disc">
            {b.activity.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
          <div className="actions">
            {data.documents
              .filter((d) => d.bookingId === id)
              .map((d) => (
                <Action key={d.id} to={'/documents/' + d.id}>
                  {d.number}
                </Action>
              ))}
          </div>
          <Action
            to={
              (b.acceptedOn ? '/estimates/structured/' : '/estimates/') +
              b.estimateId
            }
          >
            Accepted Estimate · V{b.version}
          </Action>
        </Panel>
      )}
      {(pay || timing) && (
        <Billing
          booking={b.id}
          timing={timing}
          close={() => {
            setPay(false);
            setTiming(false);
          }}
        />
      )}
      {change && (
        <ChangeDialog
          booking={b}
          clientName={client.name}
          change={change}
          onClose={() => setChange(undefined)}
        />
      )}
    </>
  );
}
