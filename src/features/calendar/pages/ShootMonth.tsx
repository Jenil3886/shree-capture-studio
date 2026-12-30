import { SkeletonLine } from '../../../components/ui/loading/LoadingSkeleton';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '../../../components/ui/ui';
import { Popup } from '../../../components/ui/controls/Popup';
import { Months } from '../../../components/ui/controls/Pickers';
import { studioModule } from '../../../app/layouts/studioContext';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import {
  dateText,
  monthDays,
  shiftDay,
  shiftMonth,
  weekdays,
} from '../calendar';
import { businessDay } from '../../../utils/businessDay';
import './shoot-month.css';

export type CalendarEntry = {
  url: string;
  kind?: 'payments' | 'calendar' | 'bookings';
  title: string;
  time?: string;
  detail?: string;
  schedule?: string;
  warning?: boolean;
};

function entryContext(entry: CalendarEntry) {
  return studioModule(entry.kind ? '/' + entry.kind : entry.url);
}

function Agenda({ entries }: { entries: CalendarEntry[] }) {
  return (
    <div className="shoot-agenda">
      {entries.length === 0 && (
        <p className="py-4 text-sm text-muted">
          Nothing scheduled for this date.
        </p>
      )}
      {entries.map((entry, i) => (
        <Link
          className="shoot-item"
          key={i}
          to={entry.url}
          data-warning={entry.warning}
          data-tone={entryContext(entry)?.tone}
        >
          <strong className="shoot-event-name">
            <WorkspaceIcon
              name={entryContext(entry)?.icon ?? 'calendar'}
              className="context-glyph size-4"
            />
            {entry.title}
          </strong>
          {entry.warning && (
            <small className="text-warning">Crew needs attention</small>
          )}
          {entry.schedule && <span>{entry.schedule}</span>}
          {entry.detail && <span>{entry.detail}</span>}
        </Link>
      ))}
    </div>
  );
}

export function MonthNavigation({
  date,
  select,
}: {
  date: string;
  select: (date: string) => void;
}) {
  const month = date.slice(0, 7);
  const title = dateText(date, { month: 'long', year: 'numeric' });
  function browse(next: string) {
    const today = businessDay();
    select(today.startsWith(next) ? today : next + '-01');
  }
  return (
    <div className="shoot-navigation">
      <div className="shoot-month">
        <button
          aria-label="Previous month"
          onClick={() => browse(shiftMonth(month, -1))}
        >
          <WorkspaceIcon name="arrow" className="size-4 rotate-180" />
        </button>
        <Popup
          aria-label={title + ', choose month and year'}
          trigger={<span aria-live="polite">{title}</span>}
        >
          {(close) => (
            <div className="calendar-picker">
              <Months
                selected={month}
                onPick={(next) => {
                  browse(next);
                  close();
                }}
              />
            </div>
          )}
        </Popup>
        <button
          aria-label="Next month"
          onClick={() => browse(shiftMonth(month, 1))}
        >
          <WorkspaceIcon name="arrow" className="size-4" />
        </button>
      </div>
      <button className="btn" onClick={() => select(businessDay())}>
        Today
      </button>
    </div>
  );
}

const longDateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const longDate = (date: string) =>
  longDateFormat.format(new Date(date + 'T00:00:00Z'));

export function ShootMonth({
  date,
  select,
  entriesFor,
  pending = false,
}: {
  date: string;
  select: (date: string) => void;
  entriesFor: (day: string) => CalendarEntry[];
  pending?: boolean;
}) {
  const [expanded, expand] = useState('');
  const month = date.slice(0, 7);
  const today = businessDay();
  const days = monthDays(month);
  const first = shiftDay(month + '-01', -days.indexOf(month + '-01'));
  const cells = Array.from({ length: Math.ceil(days.length / 7) * 7 }, (_, i) =>
    shiftDay(first, i),
  );
  return (
    <>
      <div className="shoot-grid" aria-busy={pending}>
        {weekdays.map((day) => (
          <div className="shoot-weekday" key={day}>
            {day}
          </div>
        ))}
        {cells.map((day) => {
          const current = day.startsWith(month);
          const entries = current ? entriesFor(day) : [];
          const count = entries.length;
          const label = longDate(day);
          return (
            <div key={day} className="shoot-cell" data-outside={!current}>
              <button
                className="shoot-date"
                aria-current={today === day ? 'date' : undefined}
                aria-pressed={date === day}
                aria-label={label + (count ? ' · ' + count + ' scheduled' : '')}
                onClick={() => select(day)}
              >
                <span>{Number(day.slice(-2))}</span>
                {count > 0 && (
                  <span className="shoot-dots" aria-hidden="true">
                    {entries.slice(0, 3).map((e, i) => (
                      <i
                        key={i}
                        data-warning={e.warning}
                        data-tone={entryContext(e)?.tone}
                      />
                    ))}
                  </span>
                )}
              </button>
              <div className="shoot-stack">
                {pending && current && !count && <SkeletonLine width="52%" />}
                {entries.slice(0, 2).map((entry, i) => (
                  <Link
                    className="shoot-item"
                    key={i}
                    to={entry.url}
                    title={[entry.time, entry.title, entry.detail]
                      .filter(Boolean)
                      .join(' · ')}
                    data-warning={entry.warning}
                    data-tone={entryContext(entry)?.tone}
                  >
                    <strong className="shoot-event-name">
                      <WorkspaceIcon
                        name={
                          entry.warning
                            ? 'failure'
                            : (entryContext(entry)?.icon ?? 'calendar')
                        }
                        className="context-glyph size-3.5"
                      />
                      <span>
                        {[entry.time, entry.title].filter(Boolean).join(' · ')}
                      </span>
                      {entry.warning && (
                        <span className="sr-only">Crew needs attention</span>
                      )}
                    </strong>
                    {entry.detail && <span>{entry.detail}</span>}
                  </Link>
                ))}
                {count > 2 && (
                  <button
                    className="shoot-more"
                    aria-label={'Show all events for ' + label}
                    onClick={() => expand(day)}
                  >
                    +{count - 2} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <section className="shoot-selected">
        <h2 aria-live="polite">{longDate(date)}</h2>
        {pending && !entriesFor(date).length ? (
          <div className="shoot-agenda" role="status">
            <span className="sr-only">Loading shoot calendar…</span>
            <p className="py-4">
              <SkeletonLine width="10rem" />
            </p>
          </div>
        ) : (
          <Agenda entries={entriesFor(date)} />
        )}
      </section>
      {expanded && (
        <Dialog title={longDate(expanded)} onClose={() => expand('')}>
          <Agenda entries={entriesFor(expanded)} />
        </Dialog>
      )}
    </>
  );
}
