import { type Delivery, type Due, type Event } from '../structuredEstimate';
import { Choice, DateField, Num } from './StructuredFields';

const dueLabels: Record<Due['anchor'], string> = {
  fixed: 'Fixed date',
  'event-start': 'Event starts',
  'event-end': 'Event ends',
  delivery: 'Delivery',
  selections: 'Client selections received',
  approval: 'Client approval',
  dependency: 'Named dependency fulfilled',
  acceptance: 'Quotation acceptance',
  booking: 'Booking confirmation',
};

export function dueText(
  due: Due | undefined,
  events: Event[],
  outputs: Delivery[],
) {
  if (!due) return 'Deadline to be agreed';
  if (due.anchor === 'fixed') return due.date || 'Date to be agreed';
  const scope = [...events, ...outputs].find(
    (item) => item.id === due.sourceId,
  )?.name;
  const defaultScope =
    due.anchor === 'event-start'
      ? 'First scheduled event'
      : due.anchor === 'event-end'
        ? 'Last scheduled event'
        : '';
  const offset = due.days
    ? Math.abs(due.days) + ' days ' + (due.days < 0 ? 'before' : 'after')
    : '';
  return [offset, dueLabels[due.anchor], scope || defaultScope]
    .filter(Boolean)
    .join(' · ');
}

export function DueFields({
  due,
  change,
  events,
  outputs,
  deliverable = false,
  friendly = false,
}: {
  due?: Due;
  change: (due?: Due) => void;
  events: Event[];
  outputs: Delivery[];
  deliverable?: boolean;
  friendly?: boolean;
}) {
  const anchor = due?.anchor ?? '';
  const anchors = (Object.keys(dueLabels) as Due['anchor'][]).filter(
    (key) => !deliverable || key !== 'delivery',
  );
  const sources = anchor === 'delivery' ? outputs : events;
  return (
    <div className="structured-grid">
      <Choice
        label={friendly ? 'Delivery timing' : 'Deadline trigger'}
        value={anchor}
        choices={[
          ...(deliverable ? [['', 'To be agreed'] as const] : []),
          ...anchors.map((key) => [key, dueLabels[key]] as const),
        ]}
        change={(key) => change(key ? { anchor: key } : undefined)}
      />
      {anchor === 'fixed' && (
        <DateField
          label="Due date"
          value={due?.date ?? ''}
          required
          change={(date) => change({ anchor, date })}
        />
      )}
      {due && anchor !== 'fixed' && (
        <>
          {['event-start', 'event-end', 'delivery'].includes(anchor) && (
            <Choice
              label={friendly ? 'Which event?' : 'Trigger scope'}
              value={due.sourceId ?? ''}
              choices={[
                [
                  '',
                  anchor === 'event-start'
                    ? 'First scheduled event'
                    : anchor === 'event-end'
                      ? 'Last scheduled event'
                      : 'Final booking delivery',
                ],
                ...sources.map(
                  (item) => [item.id, item.name || 'Unnamed event'] as const,
                ),
              ]}
              change={(key) => change({ ...due, sourceId: key || undefined })}
            />
          )}
          <Num
            label={
              friendly ? 'Days after (negative for before)' : 'Offset days'
            }
            value={due.days}
            min={-365}
            max={365}
            optional
            change={(days) => change({ ...due, days })}
          />
        </>
      )}
    </div>
  );
}
