import { useAccount } from '../../auth/account';
import { Button, Textarea } from '../../../components/ui/controls/Fields';
import { Dialog, DialogActions, Field, Rows } from '../../../components/ui/ui';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { studioRequest } from '../../../services/http/api';
import { uid } from '../../../types/model';
import { Panel } from '../../../components/ui/ui';
import { Form, OutputAction } from './BookingOperationForm';
import { type Gear, type View, url, err } from '../bookingOperationsModel';
import {
  type OperationsProps,
  date,
  reason,
  dependency,
} from '../bookingOperationFields';

type ScopedView = {
  status: string;
  fingerprint: string;
  bookingId?: string;
  ready: boolean;
  equipment?: Gear[];
  inventory?: View['inventory'];
  outputs?: {
    id: string;
    name: string;
    due?: string;
    anchor?: string;
    work?: View['outputs'][number]['work'];
    assigned: boolean;
  }[];
  events: {
    id: string;
    name: string;
    date: string;
    start: string;
    end: string;
    venue: string;
    completed?: string;
  }[];
};

export function DelegatedBookingOperations({
  quoteId,
  version,
  changed,
  editing: editingPage,
}: OperationsProps) {
  const { session } = useAccount();
  const grant = session.access?.bookings;
  const delivery = session.access?.delivery;
  const production = delivery?.scope === 'all' && delivery.details;
  const enabled =
    (grant?.scope === 'all' &&
      grant.details &&
      !!(
        grant.convert ||
        grant.cancel ||
        grant.schedule ||
        grant.resources ||
        grant.recordEvent
      )) ||
    (production && !!(delivery.plan || delivery.deliver));
  const [view, setView] = useState<ScopedView>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [note, setReason] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [editing, setEditing] = useState<ScopedView['events'][number]>();
  const request = useRef<{ action: string; id: string } | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void studioRequest<ScopedView>(
      url,
      { quoteId, version, requestId: uid(), action: { type: 'preview' } },
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) setView(result);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(err(cause));
      });
    return () => controller.abort();
  }, [enabled, quoteId, version, attempt]);

  async function run(action: object) {
    if (busy) return false;
    const serialized = JSON.stringify(action);
    if (!request.current || request.current.action !== serialized)
      request.current = { action: serialized, id: uid() };
    setBusy(true);
    setError('');
    try {
      await studioRequest(url, {
        quoteId,
        version,
        requestId: request.current.id,
        action,
      });
      request.current = undefined;
      setCancel(false);
      setEditing(undefined);
      setReviewed(false);
      retry((current) => current + 1);
      changed?.();
      return true;
    } catch (cause) {
      setError(err(cause));
      retry((current) => current + 1);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) return null;
  return (
    <Panel title={editingPage ? 'Production stages' : 'Accepted booking'}>
      {error && <p role="alert">{error}</p>}
      {!view ? (
        <Button onClick={() => retry((current) => current + 1)}>
          Check booking status
        </Button>
      ) : (
        <>
          <p>{view.status}</p>
          {view.bookingId && (
            <Link to={'/bookings/' + view.bookingId}>Open booking</Link>
          )}
          {!!view.events.length && (
            <Rows
              head={['Event', 'Date', 'Time', 'Venue', 'Action']}
              rows={view.events.map((event) => [
                event.name,
                event.date,
                [event.start, event.end].filter(Boolean).join(' – '),
                event.venue,
                !view.bookingId &&
                  grant?.schedule &&
                  (!event.start || !event.venue) && (
                    <Button
                      onClick={() => {
                        setReason('');
                        setEditing(event);
                      }}
                    >
                      Set timing
                    </Button>
                  ),
              ])}
            />
          )}
          {grant?.recordEvent &&
            view.bookingId &&
            view.status === 'Confirmed' &&
            view.events
              .filter((event) => !event.completed)
              .map((event) => (
                <details key={event.id}>
                  <summary>Record coverage completion · {event.name}</summary>
                  <Form
                    fields={[date]}
                    label="Complete event"
                    submit={(values) =>
                      run({ type: 'completeEvent', item: event.id, ...values })
                    }
                  />
                </details>
              ))}
          {grant?.resources && view.equipment && (
            <details>
              <summary>Equipment · {view.equipment.length} lines</summary>
              {view.equipment.map((gear) => (
                <div className="op-row" key={gear.id}>
                  <strong>
                    {gear.quantity} × {gear.name} · {gear.state}
                  </strong>
                  {gear.state === 'Pending' &&
                    gear.source !== 'studio' &&
                    (!view.bookingId || view.status === 'Confirmed') && (
                      <Form
                        fields={[reason]}
                        label="Record supplier confirmation"
                        submit={(values) =>
                          run({ type: 'supplier', item: gear.id, ...values })
                        }
                      />
                    )}
                  {((view.status === 'Confirmed' &&
                    ['Reserved', 'Supplier confirmed'].includes(gear.state)) ||
                    gear.state === 'Prepared') && (
                    <Button
                      disabled={busy}
                      onClick={() =>
                        void run({
                          type: 'equipment',
                          item: gear.id,
                          state:
                            gear.state === 'Prepared' ? 'Returned' : 'Prepared',
                        })
                      }
                    >
                      {gear.state === 'Prepared'
                        ? 'Mark returned'
                        : 'Mark prepared'}
                    </Button>
                  )}
                </div>
              ))}
              {view.status === 'Confirmed' && view.bookingId && (
                <>
                  <Button
                    disabled={busy}
                    onClick={() => void run({ type: 'reserve' })}
                  >
                    Reserve equipment
                  </Button>
                  {!!view.inventory?.length &&
                    view.events.map((event) => (
                      <details key={event.id}>
                        <summary>
                          Reserve internal equipment · {event.name}
                        </summary>
                        <Form
                          fields={[
                            [
                              'asset',
                              'Studio inventory',
                              view.inventory?.map(
                                (item, index) => index + 1 + ' · ' + item.label,
                              ),
                            ],
                            ['quantity', 'Units', 'number'],
                          ]}
                          label="Reserve units"
                          submit={(values) =>
                            run({
                              type: 'internal',
                              item: event.id,
                              asset:
                                view.inventory?.[parseInt(values.asset, 10) - 1]
                                  ?.id,
                              quantity: Number(values.quantity),
                            })
                          }
                        />
                      </details>
                    ))}
                </>
              )}
            </details>
          )}
          {production &&
            view.status === 'Confirmed' &&
            view.outputs?.map((output) => {
              const work = output.work;
              if (!work) return null;
              return (
                <details key={output.id}>
                  <summary>
                    {output.name} · {work.current}
                  </summary>
                  {output.due && <p>Target date {output.due}</p>}
                  {work.current !== 'Delivered' && delivery.plan && (
                    <>
                      {output.anchor &&
                        dependency(output.anchor) &&
                        !work.trigger && (
                          <OutputAction
                            type="trigger"
                            item={output.id}
                            fields={[date, reason]}
                            label="Record input"
                            run={run}
                          />
                        )}
                      {work.current === 'Pending' && (
                        <Form
                          fields={[
                            ['stages', 'Approved stages, separated by commas'],
                          ]}
                          label="Set custom stages"
                          submit={(values) =>
                            run({
                              type: 'workflow',
                              item: output.id,
                              stages: values.stages
                                .split(',')
                                .map((stage) => stage.trim()),
                            })
                          }
                        />
                      )}
                      <OutputAction
                        type="stage"
                        item={output.id}
                        fields={[['stage', 'Production stage', work.stages]]}
                        label="Update stage"
                        run={run}
                      />
                      <OutputAction
                        type="deadline"
                        item={output.id}
                        fields={[['date', 'Revised target', 'date'], reason]}
                        label="Update target date"
                        run={run}
                      />
                    </>
                  )}
                  {work.current !== 'Delivered' &&
                    !output.assigned &&
                    delivery.deliver &&
                    delivery.approve && (
                      <OutputAction
                        type="handoff"
                        item={output.id}
                        fields={[
                          date,
                          ['approver', 'Approved by'],
                          ['recipient', 'Recipient'],
                          reason,
                        ]}
                        label="Record final delivery"
                        run={run}
                      />
                    )}
                </details>
              );
            })}
          {!view.bookingId && grant?.convert && view.ready && (
            <>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(event) => setReviewed(event.target.checked)}
                />
                I reviewed this accepted agreement and its event schedule.
              </label>
              <Button
                disabled={!reviewed || busy}
                onClick={() =>
                  void run({
                    type: 'confirm',
                    reviewed: true,
                    fingerprint: view.fingerprint,
                    advanceException: '',
                    resourceException: '',
                  })
                }
              >
                Confirm Booking
              </Button>
            </>
          )}
          {view.bookingId && view.status === 'Confirmed' && grant?.cancel && (
            <Button
              onClick={() => {
                setReason('');
                setCancel(true);
              }}
            >
              Cancel Booking
            </Button>
          )}
        </>
      )}
      {cancel && (
        <Dialog
          title="Cancel Booking"
          busy={busy}
          onClose={() => setCancel(false)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run({ type: 'cancel', reason: note });
            }}
          >
            <Field label="Reason">
              <Textarea
                required
                value={note}
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
            {error && <p role="alert">{error}</p>}
            <DialogActions>
              <Button destructive>Cancel booking</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {editing && (
        <Dialog
          title="Set accepted event timing"
          busy={busy}
          onClose={() => setEditing(undefined)}
        >
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void run({
                type: 'timing',
                item: editing.id,
                start: data.get('start'),
                end: data.get('end'),
                venue: data.get('venue'),
                reason: note,
              });
            }}
          >
            <Field label="Start">
              <input
                className="input"
                type="time"
                name="start"
                required
                defaultValue={editing.start}
                readOnly={!!editing.start}
              />
            </Field>
            <Field label="End">
              <input
                className="input"
                type="time"
                name="end"
                required
                defaultValue={editing.end}
                readOnly={!!editing.end}
              />
            </Field>
            <Field label="Venue">
              <input
                className="input"
                name="venue"
                required
                defaultValue={editing.venue}
                readOnly={!!editing.venue}
              />
            </Field>
            <Field label="Reason">
              <Textarea
                required
                value={note}
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
            {error && <p role="alert">{error}</p>}
            <DialogActions>
              <Button>Save timing</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </Panel>
  );
}
