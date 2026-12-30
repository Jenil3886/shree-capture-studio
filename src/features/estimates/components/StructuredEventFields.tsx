import { ContextIcon } from '../../../components/ui/ContextIcon';
import {
  estimateSteps,
  productionContext,
} from '../../../app/layouts/studioContext';
import { useState } from 'react';
import { EventCrew } from '../../bookings/components/EventCrew';
import { uid } from '../../../types/model';
import {
  emptyEvent,
  type CatalogEntry,
  type Event,
  type Requirement,
  type Scope,
} from '../structuredEstimate';
import { reference, changeRow, dropRow } from '../scopeRows';
import {
  Section,
  Text,
  Choice,
  Num,
  SmallButton,
  DateField,
} from './StructuredFields';
import { CatalogPicker } from './StructuredCatalogPicker';

function Requirements({
  items,
  change,
  catalog,
}: {
  items: Requirement[];
  change: (value: Requirement[]) => void;
  catalog: CatalogEntry[];
}) {
  function add(kind: Requirement['kind'], item?: CatalogEntry) {
    change([
      ...items,
      {
        id: uid(),
        name: item?.value.name ?? '',
        kind,
        quantity: 1,
        variant: '',
        specifications: '',
        source: 'undecided',
        master: item && reference(item),
      },
    ]);
  }
  return (
    <Section title="Equipment and event services" tone="cyan" icon="camera">
      {items.map((item, index) => {
        const set = (patch: Partial<Requirement>) =>
          change(changeRow(items, item.id, patch));
        const master = catalog.find(
          (entry) =>
            entry.id === item.master?.id &&
            entry.revision === item.master?.revision,
        )?.value;
        const variants = master && 'variants' in master ? master.variants : [];
        return (
          <fieldset className="structured-row" key={item.id}>
            <legend>
              {item.kind === 'equipment' ? 'Equipment' : 'Service'} {index + 1}
            </legend>
            <div className="structured-grid">
              <Text
                label="Requirement name"
                value={item.name}
                required
                change={(name) => set({ name })}
              />
              {variants.length > 0 && (
                <Choice
                  label="Catalogue variant"
                  value={
                    variants.find((v) => v.name === item.variant)?.id ?? ''
                  }
                  choices={[
                    ['', 'Custom or unspecified'],
                    ...variants.map((v) => [v.id, v.name] as const),
                  ]}
                  change={(key) => {
                    const v = variants.find((entry) => entry.id === key);
                    set({
                      variant: v?.name ?? '',
                      ...(v && { specifications: v.specifications }),
                    });
                  }}
                />
              )}
              <Text
                label="Variant"
                value={item.variant}
                change={(variant) => set({ variant })}
              />
              <Num
                label="Requirement quantity"
                value={item.quantity}
                min={1}
                max={10000}
                change={(n) => set({ quantity: n ?? 0 })}
              />
              <Choice
                label="Fulfilment source"
                value={item.source}
                choices={['undecided', 'studio', 'rental', 'vendor', 'client']}
                change={(source) => set({ source })}
              />
              <Text
                label="Equipment or service specifications"
                value={item.specifications}
                change={(specifications) => set({ specifications })}
              />
            </div>
            <SmallButton action={() => change(dropRow(items, item.id))}>
              Remove requirement
            </SmallButton>
          </fieldset>
        );
      })}
      <div className="structured-grid">
        <CatalogPicker
          label="Add catalogue equipment"
          catalog={catalog}
          kind="equipment"
          choose={(item) => add('equipment', item)}
        />
        <CatalogPicker
          label="Add catalogue service"
          catalog={catalog}
          kind="service"
          choose={(item) => add('service', item)}
        />
      </div>
      <div className="structured-actions">
        <SmallButton action={() => add('equipment')}>
          Add custom equipment
        </SmallButton>
        <SmallButton action={() => add('service')}>
          Add custom event service
        </SmallButton>
      </div>
    </Section>
  );
}

export function EventsFields({
  scope,
  set,
  catalog,
  sample = false,
  summarize = false,
  initialEvent,
  openFirst = false,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  sample?: boolean;
  summarize?: boolean;
  initialEvent?: string;
  openFirst?: boolean;
}) {
  const items = scope.events;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      sample || summarize
        ? items
            .filter(
              (item, index) =>
                !(openFirst && index === 0) &&
                item.id !== initialEvent &&
                item.name.trim() &&
                (sample || item.date) &&
                item.coverage.length,
            )
            .map((item) => [item.id, true])
        : [],
    ),
  );
  return (
    <Section
      title={sample ? 'Events and photography team' : 'Events and coverage'}
      {...estimateSteps.events}
      expanded
    >
      {items.map((item, index) => {
        const edit = (patch: Partial<Event>) =>
          set({ events: changeRow(items, item.id, patch) });
        const canCollapse = !!(
          item.name.trim() &&
          (sample || item.date) &&
          item.coverage.length
        );
        const duplicate = () => {
          const copy = {
            ...emptyEvent(),
            name: item.name,
            venue: item.venue,
            coverage: [...item.coverage],
            crewRequirements: structuredClone(item.crewRequirements),
            requirements: item.requirements.map((row) => ({
              ...row,
              id: uid(),
            })),
          };
          set({
            events: [
              ...items.slice(0, index + 1),
              copy,
              ...items.slice(index + 1),
            ],
          });
          if (canCollapse)
            setCollapsed((current) => ({ ...current, [item.id]: true }));
        };
        if (canCollapse && collapsed[item.id])
          return (
            <div
              className="structured-row flex flex-wrap items-center justify-between gap-2"
              key={item.id}
            >
              <div>
                <strong>{item.name}</strong>
                <p className="text-muted">
                  {item.date && item.date + ' · '}
                  {item.coverage.join(', ')} ·{' '}
                  {item.crewRequirements.reduce(
                    (total, row) => total + row.quantity,
                    0,
                  )}{' '}
                  crew slots
                </p>
              </div>
              <div className="structured-actions">
                <SmallButton
                  action={() =>
                    setCollapsed((current) => ({
                      ...current,
                      [item.id]: false,
                    }))
                  }
                >
                  Edit event
                </SmallButton>
                <SmallButton action={duplicate}>Duplicate event</SmallButton>
              </div>
            </div>
          );
        return (
          <fieldset className="structured-row" key={item.id}>
            <legend>Event {index + 1}</legend>
            <div className="structured-actions">
              <SmallButton action={duplicate}>Duplicate event</SmallButton>
              {canCollapse && (
                <SmallButton
                  action={() =>
                    setCollapsed((current) => ({ ...current, [item.id]: true }))
                  }
                >
                  Collapse event
                </SmallButton>
              )}
            </div>
            <div className="structured-grid">
              <Text
                label="Event name"
                value={item.name}
                required
                change={(name) => edit({ name })}
              />
              {!sample && (
                <>
                  <DateField
                    label="Event date"
                    value={item.date}
                    required
                    change={(date) => edit({ date })}
                  />
                  <DateField
                    label="End date"
                    value={item.endDate ?? ''}
                    change={(endDate) =>
                      edit({ endDate: endDate || undefined })
                    }
                  />
                  <Text
                    label="Venue"
                    value={item.venue}
                    change={(venue) => edit({ venue })}
                  />
                  <DateField
                    label="Start time"
                    value={item.start}
                    time
                    change={(start) => edit({ start })}
                  />
                  <DateField
                    label="End time"
                    value={item.end}
                    time
                    change={(end) => edit({ end })}
                  />
                </>
              )}
            </div>
            <div
              className="structured-actions"
              aria-label="Coverage"
              role="group"
            >
              {(sample
                ? ['Photography', 'Video']
                : ['Photography', 'Video', 'Drone']
              ).map((coverage) => (
                <label
                  key={coverage}
                  className="coverage-option"
                  data-tone={productionContext(coverage).tone}
                >
                  <input
                    type="checkbox"
                    checked={item.coverage.includes(coverage)}
                    onChange={(e) =>
                      edit({
                        coverage: e.target.checked
                          ? [...item.coverage, coverage]
                          : item.coverage.filter((entry) => entry !== coverage),
                      })
                    }
                  />
                  <ContextIcon icon={productionContext(coverage).icon} />
                  {coverage}
                </label>
              ))}
            </div>
            {sample ? (
              <EventCrew
                index={index}
                showTitle={false}
                event={{ ...item, clientId: '', crew: [] }}
                submitted={false}
                compact
                packageCoverage
                onChange={(crewRequirements) => edit({ crewRequirements })}
              />
            ) : (
              <Section title="Crew requirements" tone="cyan" icon="team">
                <EventCrew
                  index={index}
                  event={{ ...item, clientId: '', crew: [] }}
                  submitted={false}
                  onChange={(crewRequirements) => edit({ crewRequirements })}
                />
              </Section>
            )}
            {sample ? (
              <Section
                title="Additional coverage and equipment"
                expanded={item.id === initialEvent}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={item.coverage.includes('Drone')}
                    onChange={(event) =>
                      edit({
                        coverage: event.target.checked
                          ? [...item.coverage, 'Drone']
                          : item.coverage.filter((value) => value !== 'Drone'),
                      })
                    }
                  />{' '}
                  Drone
                </label>
                <Requirements
                  items={item.requirements}
                  catalog={catalog}
                  change={(requirements) => edit({ requirements })}
                />
              </Section>
            ) : (
              <Requirements
                items={item.requirements}
                catalog={catalog}
                change={(requirements) => edit({ requirements })}
              />
            )}
            <SmallButton
              action={() =>
                set({
                  events: dropRow(items, item.id),
                  deliverables: scope.deliverables.map((entry) => ({
                    ...entry,
                    ...(entry.eventIds && {
                      eventIds: entry.eventIds.filter((id) => id !== item.id),
                    }),
                    ...(entry.eventId === item.id && { eventId: undefined }),
                    ...(entry.deadline?.sourceId === item.id && {
                      deadline: { ...entry.deadline, sourceId: undefined },
                    }),
                  })),
                  lines: scope.lines.map((entry) => ({
                    ...entry,
                    ...(entry.eventId === item.id && { eventId: undefined }),
                    ...(item.requirements.some(
                      (r) => r.id === entry.requirementId,
                    ) && { requirementId: undefined }),
                  })),
                  milestones: scope.milestones.map((entry) =>
                    entry.due.sourceId === item.id
                      ? { ...entry, due: { ...entry.due, sourceId: undefined } }
                      : entry,
                  ),
                })
              }
            >
              Remove event
            </SmallButton>
          </fieldset>
        );
      })}
      <SmallButton
        action={() =>
          set({
            events: [
              ...items,
              sample
                ? {
                    ...emptyEvent(),
                    name: 'Day ' + String(items.length + 1).padStart(2, '0'),
                    date: '',
                  }
                : emptyEvent(),
            ],
          })
        }
      >
        Add event
      </SmallButton>
    </Section>
  );
}

export function EventChoice({
  value,
  change,
  events,
}: {
  value?: string;
  change: (id?: string) => void;
  events: Event[];
}) {
  return (
    <Choice
      label="Event scope"
      value={value ?? ''}
      choices={[
        ['', 'Complete booking'],
        ...events.map((e) => [e.id, e.name || 'Unnamed event'] as const),
      ]}
      change={(id) => change(id || undefined)}
    />
  );
}
