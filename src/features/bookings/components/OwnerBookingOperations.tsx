import { apiUrl } from '../../../services/http/request';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { studioRequest } from '../../../services/http/api';
import { useStudio } from '../../../store/store';
import { uid } from '../../../types/model';
import { Panel } from '../../../components/ui/ui';
import { type OperationField, Form } from './BookingOperationForm';
import { type View, url, err, when, inr } from '../bookingOperationsModel';
import { reason, dependency, date, paise } from '../bookingOperationFields';

export function OwnerBookingOperations({
  quoteId,
  version,
  eventId,
  editing = false,
  changed,
}: {
  quoteId: string;
  version: number;
  eventId?: string;
  editing?: boolean;
  changed?: () => void;
}) {
  const { refresh, role } = useStudio();
  const [view, set] = useState<View>(),
    [error, report] = useState(''),
    [busy, lock] = useState(false),
    [revision, reload] = useState(0);
  const last = useRef({ data: '', id: '' });
  useEffect(() => {
    if (role !== 'owner') return;
    const ac = new AbortController();
    void studioRequest<View>(
      url,
      { quoteId, version, requestId: uid(), action: { type: 'preview' } },
      ac.signal,
    )
      .then((v) => {
        if (!ac.signal.aborted) {
          set(v);
          lock(false);
        }
      })
      .catch((e) => {
        if (!ac.signal.aborted) {
          report(err(e));
          lock(false);
        }
      });
    return () => ac.abort();
  }, [quoteId, version, revision, role]);
  async function run(action: object) {
    if (busy) return false;
    lock(true);
    report('');
    const data = JSON.stringify({ quoteId, version, action });
    if (last.current.data !== data) last.current = { data, id: uid() };
    try {
      await studioRequest(url, {
        quoteId,
        version,
        requestId: last.current.id,
        action,
      });
      last.current.data = '';
      refresh();
      changed?.();
      reload((x) => x + 1);
      return true;
    } catch (e) {
      report(err(e));
      lock(false);
      return false;
    }
  }
  if (role !== 'owner') return null;
  const v = view,
    booked = !!v?.bookingId,
    live = v?.status === 'Confirmed';
  const feedback = error && (
    <p role="alert" className="text-danger">
      {error}{' '}
      <button
        className="btn"
        onClick={() => {
          report('');
          reload((n) => n + 1);
        }}
      >
        Reload
      </button>
    </p>
  );
  if (!v) return feedback || <p>Checking accepted agreement…</p>;
  const pending = v.equipment.some((g) => g.state === 'Pending');
  const action = (
    type: string,
    label: string,
    item: string,
    fields: OperationField[] = [reason],
  ) => (
    <Form
      label={label}
      fields={fields}
      submit={(values) => run({ type, item, ...values })}
    />
  );
  const outputs = (
    <details open={editing}>
      <summary>
        Editing & delivery ·{' '}
        {v.outputs.filter((o) => o.work?.current === 'Delivered').length} /{' '}
        {v.outputs.length} delivered
      </summary>
      {v.outputs.map((o) => (
        <div className="op-row" key={o.id}>
          <b>
            {o.name} · {o.quantity} {o.unit}
          </b>
          <p>
            {o.scope} · {o.deliveryMethod} ·{' '}
            {o.specifications.map((s) => s.label + ' ' + s.value).join(' · ')}
          </p>
          <p>
            {o.deadline} {o.due ? ' · Due ' + o.due : ' · Trigger pending'}{' '}
            {o.dependencies && ' · ' + o.dependencies}
          </p>
          {o.work && (
            <strong>
              {o.work.current}
              {o.work.trigger ? ' · Input received ' + o.work.trigger : ''}
            </strong>
          )}
          {o.delivery?.map(
            (x, i) =>
              x && (
                <p key={i}>
                  Delivered to {x.recipient} · {x.delivered} · {x.offline}
                </p>
              ),
          )}
          {live && o.work && o.work.current !== 'Delivered' && (
            <details>
              <summary>Progress and handoff</summary>
              {dependency(o.anchor) &&
                !o.work.trigger &&
                action('trigger', 'Record input', o.id, [date, reason])}
              {o.work.current === 'Pending' && (
                <Form
                  fields={[['stages', 'Approved stages, separated by commas']]}
                  label="Set custom stages"
                  submit={(x) =>
                    run({
                      type: 'workflow',
                      item: o.id,
                      stages: x.stages.split(',').map((s) => s.trim()),
                    })
                  }
                />
              )}
              {action('stage', 'Update stage', o.id, [
                ['stage', 'Production stage', o.work.stages],
              ])}
              {action('deadline', 'Record operational change', o.id, [
                ['date', 'Revised target', 'date'],
                reason,
              ])}
              <p>
                Use Editing & Delivery for assigned batches. For unassigned work
                approved and handed over together, record the signed handoff
                here.
              </p>
              {!o.assigned &&
                action('handoff', 'Record final delivery', o.id, [
                  date,
                  ['approver', 'Approved by'],
                  ['recipient', 'Recipient'],
                  reason,
                ])}
            </details>
          )}
        </div>
      ))}
    </details>
  );
  const gear = v.equipment.filter((g) => !eventId || g.event === eventId);
  const equipment = (
    <details open={!!eventId || pending}>
      <summary>
        Equipment · {gear.length} lines{' '}
        {gear.some((g) => g.state === 'Pending')
          ? ' · Availability unresolved'
          : ''}
      </summary>
      {gear.map((g, i) => (
        <div key={i} className="op-row">
          <b>
            {g.quantity} × {g.name} {g.variant} ·{' '}
            {!booked && g.state === 'Reserved'
              ? 'Available · tentative'
              : g.state}
          </b>
          <p>
            {g.asset && v.inventory.find((a) => a.id === g.asset)?.label} ·{' '}
            {v.events.find((e) => e.id === g.event)?.name} · {g.source}{' '}
            {g.proof} · {when(g.start)} to {when(g.end)}
          </p>
          {g.state === 'Pending' &&
            g.source !== 'studio' &&
            (!booked || live) &&
            action('supplier', 'Record supplier confirmation', g.id)}
          {((live && ['Reserved', 'Supplier confirmed'].includes(g.state)) ||
            g.state === 'Prepared') && (
            <button
              className="btn"
              onClick={() =>
                run({
                  type: 'equipment',
                  item: g.id,
                  state: g.state === 'Prepared' ? 'Returned' : 'Prepared',
                })
              }
            >
              {g.state === 'Prepared' ? 'Mark returned' : 'Mark prepared'}
            </button>
          )}
        </div>
      ))}
      {live && pending && (
        <button className="btn" onClick={() => run({ type: 'reserve' })}>
          Check and reserve outstanding equipment
        </button>
      )}
    </details>
  );
  const events = v.events
    .filter((e) => !eventId || eventId === e.id)
    .map((e) => {
      const tasks = v.tasks.filter(
        (x) =>
          x.event === e.id && !['Cancelled', 'Replaced'].includes(x.status),
      );
      return (
        <div key={e.id} className="op-row">
          <b>
            {e.name} · {e.date} {e.start} –{' '}
            {e.endDate !== e.date ? e.endDate : ''} {e.end}
          </b>
          <p>
            {e.venue} ·{' '}
            {e.crewRequirements
              .map((r) => r.quantity + ' × ' + r.label)
              .join(' · ')}
          </p>
          {!booked && v.schedule && (
            <p>
              {v.availableCrew[e.id]} team members free in this window. Review
              qualifications and staffing before confirmation.
            </p>
          )}
          {!booked && (!e.venue || !e.start) && (
            <Form
              fields={[
                ['start', 'Start', 'time'],
                ['end', 'End', 'time'],
                ['venue', 'Venue'],
                reason,
              ]}
              label="Complete tentative schedule"
              submit={(x) => run({ ...x, item: e.id, type: 'timing' })}
            />
          )}
          {live && v.inventory.length > 0 && (
            <details>
              <summary>Reserve internal equipment</summary>
              <Form
                fields={[
                  [
                    'asset',
                    'Studio inventory',
                    v.inventory.map((x, i) => i + 1 + ' · ' + x.label),
                  ],
                  ['quantity', 'Units', 'number'],
                ]}
                label="Reserve units"
                submit={(x) =>
                  run({
                    type: 'internal',
                    item: e.id,
                    asset: v.inventory[parseInt(x.asset) - 1].id,
                    quantity: Number(x.quantity),
                  })
                }
              />
            </details>
          )}
          {booked && (
            <p>
              {tasks.filter((t) => t.name).length} / {tasks.length} staffed ·{' '}
              {tasks
                .map((t) => t.name)
                .filter(Boolean)
                .join(', ') || 'No crew assigned'}{' '}
              {e.completed && ' · Completed ' + e.completed}
            </p>
          )}
          {live && !e.completed && (
            <details>
              <summary>Record coverage completion</summary>
              {action('completeEvent', 'Complete event', e.id, [date])}
            </details>
          )}
        </div>
      );
    });
  const cost = v.actual;
  return (
    <Panel
      title={
        editing
          ? 'Production stages'
          : eventId
            ? 'Event resources'
            : booked
              ? 'Accepted agreement'
              : 'Booking conversion preview'
      }
    >
      <fieldset className="op-panel" disabled={busy}>
        {feedback}
        {editing ? (
          outputs
        ) : eventId ? (
          <>
            {events}
            {equipment}
          </>
        ) : (
          <>
            <div className="op-head">
              <strong>
                {v.number} · V{version} · {v.status}
              </strong>
              <span>
                {v.client} · Accepted {when(Date.parse(v.acceptedAt))}
              </span>
              <div className="actions">
                <a
                  className="text-accent"
                  href={apiUrl(
                    '/workspace/quotations/' + quoteId + '/' + version + '/pdf',
                  )}
                >
                  Archived PDF
                </a>
                {booked && (
                  <Link className="text-accent" to={'/bookings/' + v.bookingId}>
                    Booking details
                  </Link>
                )}
              </div>
            </div>
            <div className="op-metrics">
              {[
                ['Agreed', v.total],
                [
                  booked ? 'Advance at confirmation' : 'Verified advance',
                  v.advance ?? v.paid,
                ],
                ['Received', v.received],
                [
                  v.status === 'Cancelled'
                    ? 'Unsettled balance'
                    : 'Outstanding',
                  Math.max(0, v.total - v.received),
                ],
              ].map(([name, n]) => (
                <div key={name}>
                  {name}
                  <strong>{inr(Number(n))}</strong>
                </div>
              ))}
            </div>
            {!booked && v.received > v.total && (
              <p>
                {inr(v.received - v.total)} will remain as client credit after
                confirmation.
              </p>
            )}
            {!booked && (
              <>
                <p>
                  Confirmation creates one booking and order, {v.events.length}{' '}
                  events, {v.positions} crew positions, {v.milestones.length}{' '}
                  instalments and one editing job with {v.outputs.length}{' '}
                  outputs. Equipment holds are listed below.
                </p>
                <details open={v.required === undefined}>
                  <summary>
                    Owner approval ·{' '}
                    {v.required === undefined
                      ? 'Advance undecided'
                      : inr(v.required) + ' required'}
                  </summary>
                  <Form
                    fields={[
                      ['required', 'Required advance (₹)', 'number'],
                      reason,
                    ]}
                    initial={{
                      required: String((v.required ?? v.expectedAdvance) / 100),
                    }}
                    label="Approve threshold"
                    submit={(x) =>
                      run({
                        type: 'approve',
                        required: paise(x.required),
                        reason: x.reason,
                      })
                    }
                  />
                </details>
                <details open>
                  <summary>Advance reconciliation</summary>
                  <p>
                    Expected by confirmation · {inr(v.expectedAdvance)}. Record
                    each payment separately, then verify it.
                  </p>
                  <Form
                    fields={[
                      ['paise', 'Amount (₹)', 'number'],
                      date,
                      ['mode', 'Method', ['UPI', 'Cash', 'Bank Transfer']],
                      ['reference', 'Transaction reference'],
                      reason,
                    ]}
                    label="Record payment"
                    submit={(x) =>
                      run({ ...x, type: 'collect', paise: paise(x.paise) })
                    }
                  />
                  {v.advances.map((x) => (
                    <div className="op-row" key={x.payment}>
                      <Link
                        to={'/documents/' + x.receipt}
                        className="text-accent"
                      >
                        {x.reference} · {inr(x.net)} · {x.mode} · {x.date}
                      </Link>{' '}
                      {x.verified ? 'Verified' : 'Pending reconciliation'}
                      {!x.verified && x.net > 0 && (
                        <Form
                          fields={[reason]}
                          label="Verify payment"
                          submit={(y) =>
                            run({ ...y, type: 'verify', payment: x.payment })
                          }
                        />
                      )}
                      {x.net > 0 && (
                        <details>
                          <summary>Record actual refund</summary>
                          <Form
                            fields={[
                              ['paise', 'Amount refunded (₹)', 'number'],
                              reason,
                            ]}
                            label="Record refund"
                            submit={(y) =>
                              run({
                                type: 'refund',
                                payment: x.payment,
                                paise: paise(y.paise),
                                reason: y.reason,
                              })
                            }
                          />
                        </details>
                      )}
                    </div>
                  ))}
                </details>
              </>
            )}
            <details open={!booked}>
              <summary>Coverage · {v.positions} crew positions</summary>
              {events}
            </details>
            <details open>
              <summary>Payment schedule</summary>
              {v.milestones.map((m) => (
                <div key={m.id} className="op-row">
                  <b>
                    {m.name} · {inr(m.amountPaise)} · {m.status}
                  </b>
                  <p>
                    {m.basis} · {m.due} {m.date && ' · ' + m.date} · Remaining{' '}
                    {inr(m.amountPaise - m.allocated)}
                  </p>
                  {live &&
                    !m.date &&
                    dependency(m.anchor) &&
                    action('trigger', 'Record trigger', m.id, [date, reason])}
                </div>
              ))}
            </details>
            {equipment}
            {v.exceptions?.map((x, i) => (
              <p key={i}>Owner exception · {x}</p>
            ))}
            {outputs}
            {cost && (
              <details>
                <summary>Owner profitability · provisional</summary>
                <p>
                  Estimated cost{' '}
                  {v.estimated === null ? 'unknown' : inr(v.estimated)} ·
                  Estimated gross profit{' '}
                  {v.estimated === null
                    ? 'unknown'
                    : inr(v.total - v.estimated)}
                </p>
                <p>
                  Recorded cost {inr(cost.incurred)} · Team due{' '}
                  {inr(cost.teamDue)} · Suppliers due {inr(v.supplierDue)}
                </p>
                <p>
                  Recorded gross profit{' '}
                  {v.status === 'Cancelled'
                    ? 'pending settlement'
                    : inr(v.total - cost.incurred)}{' '}
                  {v.total > 0 &&
                    v.status !== 'Cancelled' &&
                    ' · ' +
                      (((v.total - cost.incurred) * 100) / v.total).toFixed(1) +
                      '% margin'}
                </p>
                <p>
                  {cost.reasons.join(' · ') ||
                    'Verify outstanding costs before close.'}
                </p>
              </details>
            )}
            {!booked &&
              (!v.schedule ? (
                <p>
                  Complete timing, venue and studio timezone review before
                  scheduling.
                </p>
              ) : (
                v.required !== undefined &&
                !v.unverified && (
                  <Form
                    fields={[
                      ...(v.paid < v.required
                        ? [
                            [
                              'advanceException',
                              'Owner exception for advance shortfall',
                            ] as OperationField,
                          ]
                        : []),
                      ...(pending
                        ? [
                            [
                              'resourceException',
                              'Owner exception for unresolved equipment',
                            ] as OperationField,
                          ]
                        : []),
                      [
                        'reviewed',
                        'I reviewed staffing, availability and the accepted commitments',
                        'checkbox',
                      ],
                    ]}
                    label="Confirm booking"
                    submit={(x) =>
                      run({
                        type: 'confirm',
                        reviewed: true,
                        advanceException: x.advanceException || '',
                        resourceException: x.resourceException || '',
                        fingerprint: v.fingerprint,
                      })
                    }
                  />
                )
              ))}
            <details>
              <summary>Operational history</summary>
              {v.history.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </details>
            {live && (
              <details>
                <summary>Cancel booking</summary>
                <p>
                  Unfinished work will stop. Return prepared equipment
                  separately. No refund is issued.
                </p>
                <Form
                  fields={[reason]}
                  label="Confirm cancellation"
                  submit={(x) => run({ type: 'cancel', reason: x.reason })}
                />
              </details>
            )}
          </>
        )}
      </fieldset>
    </Panel>
  );
}
