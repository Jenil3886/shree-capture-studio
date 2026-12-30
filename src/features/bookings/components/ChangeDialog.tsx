import { useAccount } from '../../auth/account';
import { eventTimingError } from '../../../utils/timeInput';
import { useQuery } from '../../../hooks/useQuery';
import { crewText, type Assignment } from '../../workspace/work';
import { Button, Input, Checkbox } from '../../../components/ui/controls/Fields';
import { Option, DatePicker, Select, TimePicker } from '../../../components/ui/controls';
import { useState } from 'react';
import { Dialog, DialogActions, Field } from '../../../components/ui/ui';
import { useStudio } from '../../../store/store';
import { scheduleLabel } from '../../calendar/eventSchedule';
import { type Booking, type Shoot } from '../../../types/model';
import { type Change } from '../pages/Booking';

export function ChangeDialog({
  booking,
  clientName,
  change,
  onClose,
}: {
  booking: Booking;
  clientName: string;
  change: Change;
  onClose: () => void;
}) {
  const { run, saving, role } = useStudio();
  const scoped = role === 'custom';
  const { notify } = useAccount();
  const [eventId, setEventId] = useState(booking.events[0]?.id ?? '');
  const original = booking.events.find((e) => e.id === eventId);
  const [draft, setDraft] = useState<Partial<Shoot>>({});
  const [reason, setReason] = useState('');
  const preview = useQuery<{ items: Assignment[] }>(
    scoped ? '' : 'assignments/project/' + booking.id,
  );
  const updated = original && { ...original, ...draft };
  const timingError =
    change === 'Reschedule' && updated ? eventTimingError(updated) : undefined;
  return (
    <Dialog
      size={change === 'Reschedule' ? 'wide' : 'default'}
      title={change}
      subtitle={clientName}
      busyLabel={
        change === 'Cancel Booking'
          ? 'Cancelling booking…'
          : 'Saving booking change…'
      }
      onClose={onClose}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if ((change !== 'Cancel Booking' && !updated) || timingError) return;
          const payload =
            change === 'Cancel Booking'
              ? { kind: 'cancel' as const }
              : change === 'Reschedule'
                ? {
                    kind: 'schedule' as const,
                    eventId,
                    date: updated!.date,
                    start: updated!.start,
                    end: updated!.end,
                    endDate: updated!.endDate,
                    venue: updated!.venue,
                  }
                : {
                    kind: 'coverage' as const,
                    eventId,
                    coverage: updated!.coverage,
                  };
          if (
            await run({
              type: 'booking.change',
              id: booking.id,
              change: payload,
              reason,
            })
          ) {
            notify({
              kind: 'success',
              text:
                change === 'Cancel Booking'
                  ? 'Booking cancelled.'
                  : 'Booking updated.',
            });
            onClose();
          }
        }}
      >
        {change !== 'Cancel Booking' && original && updated && (
          <>
            <Field label="Event">
              <Select
                value={eventId}
                onValueChange={(selectedValue) => {
                  setEventId(selectedValue);
                  setDraft({});
                }}
              >
                {booking.events.map((e) => (
                  <Option value={e.id} key={e.id}>
                    {e.name}
                  </Option>
                ))}
              </Select>
            </Field>
            {change === 'Reschedule' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="New date">
                  <DatePicker
                    required
                    value={updated.date}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, date: selectedValue })
                    }
                  />
                </Field>
                <Field label="New venue">
                  <Input
                    value={updated.venue}
                    onChange={(e) =>
                      setDraft({ ...draft, venue: e.target.value })
                    }
                  />
                </Field>
                <Field label="New start time (optional)">
                  <TimePicker
                    value={updated.start}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, start: selectedValue })
                    }
                  />
                </Field>
                <Field label="New end time (optional)">
                  <TimePicker
                    value={updated.end}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, end: selectedValue })
                    }
                  />
                </Field>
                <Field label="New end date (optional)">
                  <DatePicker
                    min={updated.date}
                    value={updated.endDate ?? ''}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, endDate: selectedValue })
                    }
                  />
                </Field>
              </div>
            ) : (
              <fieldset className="actions">
                <legend>New coverage</legend>
                {['Photography', 'Video', 'Drone'].map((name) => (
                  <label key={name} className="flex gap-2">
                    <Checkbox
                      checked={updated.coverage.includes(name)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          coverage: e.target.checked
                            ? [...updated.coverage, name]
                            : updated.coverage.filter((s) => s !== name),
                        })
                      }
                    />
                    {name}
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}
        <Field label="Reason">
          <Input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="panel">
            <h3>Before</h3>
            <p>
              {change === 'Cancel Booking'
                ? booking.status
                : change === 'Reschedule'
                  ? original &&
                    [scheduleLabel(original), original.venue]
                      .filter(Boolean)
                      .join(' · ')
                  : original?.coverage.join(', ')}
            </p>
          </div>
          <div className="panel">
            <h3>After</h3>
            <p>
              {change === 'Cancel Booking'
                ? 'Cancelled · removed from active calendar'
                : change === 'Reschedule'
                  ? updated &&
                    [scheduleLabel(updated), updated.venue]
                      .filter(Boolean)
                      .join(' · ')
                  : updated?.coverage.join(', ')}
            </p>
          </div>
        </div>
        {timingError && (
          <p role="alert">
            {timingError === 'end-date'
              ? 'Choose an end date on or after the event date.'
              : 'Choose a later end time or set a later end date.'}
          </p>
        )}
        <DialogActions>
          <div className="text-sm text-muted">
            {!scoped && change !== 'Revise Coverage' && (
              <p>
                Affected crew ·{' '}
                {preview.error ||
                  (!preview.data
                    ? 'Checking…'
                    : (change === 'Reschedule' && original
                        ? [original]
                        : booking.events
                      )
                        .map(
                          (e) =>
                            e.name +
                            ' · ' +
                            crewText(
                              preview.data!.items.filter(
                                (a) => a.status !== 'Completed',
                              ),
                              e,
                            ),
                        )
                        .join(' / '))}
              </p>
            )}
          </div>
          <Button
            disabled={
              !!timingError ||
              (!scoped &&
                change !== 'Revise Coverage' &&
                (preview.loading || !!preview.error))
            }
            className={change === 'Cancel Booking' ? 'btn' : 'btn primary'}
            destructive={change === 'Cancel Booking'}
          >
            {saving
              ? 'Saving…'
              : change === 'Cancel Booking'
                ? 'Cancel booking'
                : 'Confirm Change'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
