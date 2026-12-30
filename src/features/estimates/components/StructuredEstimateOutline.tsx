import { memo } from 'react';
import { CommercialSummary } from './StructuredCommercialSummary';
import { Section } from './StructuredFields';
import { dueText } from './StructuredTimingFields';
import { crewTextRows, crewTotal } from '../../bookings/crew';
import { type Scope, type Totals } from '../structuredEstimate';

export function Outline({ scope }: { scope: Scope }) {
  return (
    <ul className="structured-list">
      {scope.events.map((event) => (
        <li key={event.id}>
          {event.name || 'Unnamed event'} · {event.date || 'Date to be agreed'}
          {event.endDate &&
            event.endDate !== event.date &&
            ' to ' + event.endDate}
          {event.start && ' · ' + event.start + '–' + event.end}
          {event.venue && ' · ' + event.venue}
          {' · '}
          {event.coverage.join(', ')}
          {!!event.crewRequirements.length && (
            <p>{crewTextRows(event.crewRequirements).join(' · ')}</p>
          )}
          {!!event.requirements.length && (
            <ul className="structured-list">
              {event.requirements.map((item) => (
                <li key={item.id}>
                  {item.quantity} × {item.name || 'Unnamed requirement'}
                  {' · '}
                  {item.kind}
                  {item.variant && ' · ' + item.variant}
                  {item.specifications && ' · ' + item.specifications}
                  {' · '}
                  {item.source}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

export function DeliverableOutline({ scope }: { scope: Scope }) {
  return (
    <ul className="structured-list">
      {scope.deliverables.map((item) => (
        <li key={item.id}>
          {item.quantity} {item.unit} · {item.name || 'Unnamed deliverable'}
          {' · '}
          {item.coverageMode === 'selected'
            ? scope.events
                .filter((e) => item.eventIds?.includes(e.id))
                .map((e) => e.name)
                .join(', ')
            : item.coverageMode === 'combined'
              ? 'Combined coverage'
              : item.coverageMode === 'all'
                ? 'All booked functions'
                : scope.events.find((e) => e.id === item.eventId)?.name}
          <div>
            {[item.description, item.editingStyle, item.aspectRatio]
              .filter(Boolean)
              .join(' · ')}
          </div>
          {Object.entries(item.specifications).map(
            ([key, value]) => ' · ' + key + ' ' + value,
          )}
          {item.deliveryMethod && ' · ' + item.deliveryMethod}
          {scope.showDeliveryTimelines && item.deadline && (
            <div>
              {dueText(item.deadline, scope.events, scope.deliverables)}
            </div>
          )}
          {item.dependencies && (
            <div>Client dependencies · {item.dependencies}</div>
          )}
          {item.notes && <div>{item.notes}</div>}
          {item.galleryAccessDays !== undefined && (
            <div>
              Gallery access · {item.galleryAccessDays} days after delivery
            </div>
          )}
          {item.retentionDays !== undefined && (
            <div>
              Studio retention · {item.retentionDays} days after delivery
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PolicyOutline({ scope }: { scope: Scope }) {
  return (
    <ol className="list-decimal pl-5">
      {scope.clauses.map((item) => (
        <li className="mb-2 whitespace-pre-wrap" key={item.id}>
          <strong>{item.topic}</strong>
          <div>{item.text}</div>
        </li>
      ))}
    </ol>
  );
}

export const DraftSummary = memo(function DraftSummary({
  scope,
  totals,
}: {
  scope: Scope;
  totals?: Totals;
}) {
  return (
    <>
      <p>
        {scope.events.length} events · {crewTotal(scope.events)} crew slots
        across events ·{' '}
        {scope.events.reduce(
          (count, event) => count + event.requirements.length,
          0,
        )}{' '}
        requirements · {scope.deliverables.length} deliverables
      </p>
      <CommercialSummary scope={scope} totals={totals} />
      <Section title="Coverage and deliverable summary">
        <Outline scope={scope} />
        <DeliverableOutline scope={scope} />
      </Section>
      {!scope.milestones.length && (
        <p className="text-muted">Payment schedule to be agreed.</p>
      )}
    </>
  );
});
