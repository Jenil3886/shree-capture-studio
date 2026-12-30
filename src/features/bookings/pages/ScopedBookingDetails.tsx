import { useAccount } from '../../auth/account';
import { useConfirmation } from '../../../app/providers/confirmation';
import { BookingOperations } from './BookingOperations';
import { Button } from '../../../components/ui/controls/Fields';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heading, Missing, Panel, Rows, StatusBadge } from '../../../components/ui/ui';
import { useStudio } from '../../../store/store';
import { scheduleLabel } from '../../calendar/eventSchedule';
import { type Change } from './Booking';
import { ChangeDialog } from '../components/ChangeDialog';

export function ScopedBookingDetails() {
  const { data, run, saving, refresh } = useStudio();
  const { session } = useAccount();
  const { id } = useParams();
  const [change, setChange] = useState<Change>();
  const confirm = useConfirmation();
  const booking = data.bookings.find((row) => row.id === id);
  const access = session.access?.bookings;
  if (!booking) return <Missing label="Booking not found" />;
  const enabled = access?.scope === 'all' && booking.status === 'Confirmed';
  const legacy = enabled && !booking.acceptedOn;
  return (
    <>
      <Link to="/bookings" className="text-accent">
        Back to Bookings
      </Link>
      <Heading
        title={booking.events[0]?.name || 'Booking'}
        eyebrow="Booking schedule"
        actions={<StatusBadge>{booking.status}</StatusBadge>}
      />
      <Panel title="Scheduled events">
        <Rows
          head={['Event', 'Schedule', 'Venue', 'Coverage']}
          rows={booking.events.map((event) => [
            event.name,
            scheduleLabel(event),
            event.venue || 'TBC',
            event.coverage.join(', '),
          ])}
          emptyLabel="No scheduled events."
        />
        <div className="actions">
          {legacy && access.schedule && (
            <Button onClick={() => setChange('Reschedule')}>Reschedule</Button>
          )}
          {legacy && access.coverage && (
            <Button onClick={() => setChange('Revise Coverage')}>
              Revise Coverage
            </Button>
          )}
          {legacy && access.cancel && (
            <Button onClick={() => setChange('Cancel Booking')}>
              Cancel Booking
            </Button>
          )}
          {enabled && access.complete && (
            <Button
              disabled={saving}
              onClick={async () => {
                await confirm({
                  title: 'Complete booking?',
                  description:
                    'All deliverables must be delivered before the booking can be completed.',
                  confirmLabel: 'Complete booking',
                  onConfirm: async () => {
                    await run({ type: 'booking.complete', id: booking.id });
                  },
                });
              }}
            >
              Complete Booking
            </Button>
          )}
        </div>
      </Panel>
      {booking.acceptedOn && booking.estimateId && booking.version && (
        <BookingOperations
          quoteId={booking.estimateId}
          version={booking.version}
          changed={refresh}
        />
      )}
      {change && (
        <ChangeDialog
          booking={booking}
          clientName="Booking schedule"
          change={change}
          onClose={() => setChange(undefined)}
        />
      )}
    </>
  );
}
