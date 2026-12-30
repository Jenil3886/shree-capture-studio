import { shiftDay } from './calendar';
import { formatClockTime } from '../../utils/timeInput';
import { type StudioData, type Shoot } from '../../types/model';
import { dateLabel } from '../../utils/dates';

export const allShoots = (data: StudioData) => [
  ...data.shoots,
  ...data.bookings
    .filter((b) => b.status !== 'Cancelled')
    .flatMap((b) => b.events),
];

export function hasEventTimes(event: Pick<Shoot, 'start' | 'end'>) {
  return Boolean(event.start && event.end);
}

// Date-only work reserves the date for conflict detection. These bounds
// are internal and never displayed as confirmed work or reporting times.
export function eventBounds(
  event: Pick<Shoot, 'date' | 'start' | 'end' | 'endDate'>,
) {
  const allDay = !hasEventTimes(event);
  return {
    allDay,
    start: event.date + 'T' + (allDay ? '00:00' : event.start),
    end: (event.endDate || event.date) + 'T' + (allDay ? '24:00' : event.end),
  };
}

export function overlap(a: Shoot, b: Shoot) {
  if (
    a.id === b.id ||
    !a.date ||
    !b.date ||
    !a.crew.some((name) => b.crew.includes(name))
  )
    return false;
  const first = eventBounds(a);
  const second = eventBounds(b);
  return first.start < second.end && second.start < first.end;
}

export function nextDay(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
  const day = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date)
    return '';
  return shiftDay(date, 1);
}

type EventSchedule = Pick<Shoot, 'date' | 'endDate' | 'start' | 'end'>;

// Schedule dates and times are IST wall-clock values. Format the stored
// calendar day directly and never shift the time through a local Date.
export function scheduleDateLabel(event: Pick<Shoot, 'date' | 'endDate'>) {
  if (!nextDay(event.date)) return '';
  const endDate = event.endDate;
  return endDate && endDate > event.date && nextDay(endDate)
    ? dateLabel(event.date) + ' – ' + dateLabel(endDate)
    : dateLabel(event.date);
}

export function scheduleTimeLabel(event: Pick<Shoot, 'start' | 'end'>) {
  const start = formatClockTime(event.start);
  const end = formatClockTime(event.end);
  if (start && end) return start + ' – ' + end + ' IST';
  if (start) return 'Starts at ' + start + ' IST';
  return end ? 'Ends at ' + end + ' IST' : '';
}

export function scheduleLabel(event: EventSchedule) {
  return [scheduleDateLabel(event), scheduleTimeLabel(event)]
    .filter(Boolean)
    .join(' · ');
}

export function compareSchedules(a: EventSchedule, b: EventSchedule) {
  return (
    (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31') ||
    (a.start || '24:00').localeCompare(b.start || '24:00')
  );
}
