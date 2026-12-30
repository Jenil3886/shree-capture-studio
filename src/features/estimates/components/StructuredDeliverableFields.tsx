import { catalogueDeadline } from '../structuredEstimate';
import { ContextIcon } from '../../../components/ui/ContextIcon';
import {
  estimateSteps,
  productionContext,
} from '../../../app/layouts/studioContext';
import { Combobox, Option } from '../../../components/ui/controls';
import { useState } from 'react';
import { Textarea } from '../../../components/ui/controls/Fields';
import { Field } from '../../../components/ui/ui';
import { uid } from '../../../types/model';
import {
  emptyOutput,
  specKeys,
  starters,
  suggestedFields,
  type CatalogEntry,
  type Delivery,
  type Scope,
} from '../structuredEstimate';
import { Num, Text, Section, Choice, SmallButton } from './StructuredFields';
import { reference, changeRow, dropRow } from '../scopeRows';
import { DueFields, dueText } from './StructuredTimingFields';
import { CatalogPicker } from './StructuredCatalogPicker';

export function StarterPicker({
  choose,
}: {
  choose: (s: (typeof starters)[number]) => void;
}) {
  return (
    <Field label="Start from a deliverable type">
      <Combobox
        value=""
        onValueChange={(v) => {
          const match = starters.find((s) => s.name === v);
          if (match) choose(match);
        }}
      >
        <Option value="">Choose…</Option>
        {starters.map((s) => (
          <Option key={s.name} value={s.name}>
            {s.name}
          </Option>
        ))}
      </Combobox>
    </Field>
  );
}

export function OutputFieldsEditor({
  item,
  edit,
  fields,
  compact = false,
}: {
  item: Delivery | ReturnType<typeof emptyOutput>;
  edit: (patch: Partial<Delivery>) => void;
  fields: readonly (typeof specKeys)[number][];
  compact?: boolean;
}) {
  const deliverySettings = (
    <>
      <Num
        label="Studio retention days after delivery"
        value={item.retentionDays}
        min={1}
        max={3650}
        optional
        change={(retentionDays) => edit({ retentionDays })}
      />
      <Text
        label="Client dependencies"
        value={item.dependencies}
        change={(dependencies) => edit({ dependencies })}
      />
      <Text
        label="Private deliverable notes"
        value={item.notes}
        change={(notes) => edit({ notes })}
      />
    </>
  );
  return (
    <>
      <div className="structured-grid">
        <Num
          label="Deliverable quantity"
          value={item.quantity}
          min={1}
          max={10000}
          change={(n) => edit({ quantity: n ?? 0 })}
        />
        <Text
          label="Deliverable unit"
          value={item.unit}
          required
          change={(unit) => edit({ unit })}
        />
        <Text
          label="Delivery method"
          value={item.deliveryMethod}
          change={(deliveryMethod) => edit({ deliveryMethod })}
        />
        <Text
          label="Client-facing description"
          multiline
          value={item.description ?? ''}
          change={(description) => edit({ description })}
        />
        {(item.category === 'Photography' ||
          fields.includes('resolution') ||
          fields.includes('duration') ||
          item.editingStyle) && (
          <Text
            label="Editing style"
            value={item.editingStyle ?? ''}
            change={(editingStyle) => edit({ editingStyle })}
          />
        )}
        {(fields.includes('duration') || item.aspectRatio) && (
          <Text
            label="Aspect ratio"
            value={item.aspectRatio ?? ''}
            change={(aspectRatio) => edit({ aspectRatio })}
          />
        )}
        {fields.map((key) =>
          key === 'pages' || key === 'copies' ? (
            <Num
              key={key}
              label={key === 'pages' ? 'Album pages' : 'Number of copies'}
              value={item.specifications[key]}
              min={1}
              max={10000}
              optional
              change={(value) =>
                edit({
                  specifications: { ...item.specifications, [key]: value },
                })
              }
            />
          ) : key === 'resolution' ? (
            <Field key={key} label="Resolution">
              <input
                className="input"
                list="video-resolutions"
                placeholder="Not applicable"
                value={item.specifications.resolution ?? ''}
                onChange={(e) =>
                  edit({
                    specifications: {
                      ...item.specifications,
                      resolution: e.target.value || undefined,
                    },
                  })
                }
              />
            </Field>
          ) : (
            <Text
              key={key}
              label={key[0].toUpperCase() + key.slice(1)}
              value={item.specifications[key] ?? ''}
              change={(value) =>
                edit({
                  specifications: {
                    ...item.specifications,
                    [key]: value || undefined,
                  },
                })
              }
            />
          ),
        )}
        {(item.galleryAccessDays !== undefined ||
          !['Album', 'Physical media', 'Raw media', 'Film'].includes(
            item.category ?? '',
          )) && (
          <Num
            label="Gallery access days after delivery"
            value={item.galleryAccessDays}
            min={1}
            max={3650}
            optional
            change={(galleryAccessDays) => edit({ galleryAccessDays })}
          />
        )}
      </div>
      {compact ? (
        <Section title="Delivery details and private notes">
          {deliverySettings}
        </Section>
      ) : (
        deliverySettings
      )}
    </>
  );
}

function inferredDeliverableCategory(item: Delivery) {
  const example = [item.category, item.name, item.unit]
    .filter(Boolean)
    .join(' ');
  if (/\braw\b|handoff/i.test(example)) return 'Raw media';
  if (/galler(?:y|ies)/i.test(example)) return 'Gallery';
  if (/album|photobook/i.test(example)) return 'Album';
  if (/film|video|reel|cinematic/i.test(example)) return 'Film';
  if (/usb|physical media/i.test(example)) return 'Physical media';
  if (/photo|portrait/i.test(example)) return 'Photography';
  return item.category;
}

export function QuotationDelivery({
  scope,
  set,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
}) {
  const media = scope.deliverables.filter(
    (item) =>
      /video|film|reel|photograph|photos?|highlight|teaser/i.test(
        [item.name, item.unit, item.category].join(' '),
      ) && !/raw|gallery|album|print|social|instagram post/i.test(item.name),
  );
  const defaultNote =
    media.length &&
    media.every((item) => item.deliveryMethod === 'Client-provided hard drive')
      ? 'All final photographs and videos included in the selected package will be delivered on a hard drive provided by the client. The client is responsible for providing a compatible hard drive with sufficient storage capacity.'
      : '';
  return (
    <div className="stack">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={!!scope.showDeliveryTimelines}
          onChange={(event) =>
            set({ showDeliveryTimelines: event.target.checked })
          }
        />{' '}
        Show delivery timelines in quotation
      </label>
      {scope.showDeliveryTimelines && (
        <p className="text-sm text-muted">
          Confirm these delivery commitments before sharing.
        </p>
      )}
      <Field label="Delivery notes for clients (optional)">
        <Textarea
          className="quotation-delivery-notes"
          value={scope.deliveryNotes ?? defaultNote}
          maxLength={4000}
          onChange={(event) => set({ deliveryNotes: event.target.value })}
        />
      </Field>
    </div>
  );
}

export function DeliverableFields({
  scope,
  set,
  catalog,
  compact = false,
  heldIds,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  compact?: boolean;
  heldIds?: string[];
}) {
  const [originalRows] = useState(
    () => new Set(scope.deliverables.map(({ id }) => id)),
  );
  function add(entry?: CatalogEntry) {
    const master =
      entry?.value.kind === 'deliverable' ? entry.value : undefined;
    set({
      deliverables: [
        ...scope.deliverables,
        {
          ...(master?.defaults ?? emptyOutput()),
          deadline: catalogueDeadline(entry),
          category: master?.category,
          description: master?.defaults.description,
          id: uid(),
          name: master?.name ?? '',
          master: entry && reference(entry),
        },
      ],
    });
  }
  return (
    <Section
      title={compact ? 'Deliverables' : 'Structured deliverables'}
      {...estimateSteps.deliverables}
      expanded={compact}
    >
      <QuotationDelivery scope={scope} set={set} />
      <datalist id="video-resolutions">
        <option value="4K UHD" />
        <option value="Full HD" />
      </datalist>
      {scope.deliverables.map((item, index) => {
        const edit = (patch: Partial<Delivery>) =>
          set({ deliverables: changeRow(scope.deliverables, item.id, patch) });
        const master = catalog.find(
          (record) =>
            record.id === item.master?.id &&
            record.revision === item.master?.revision,
        )?.value;
        const category =
          compact && master?.kind !== 'deliverable'
            ? inferredDeliverableCategory(item)
            : item.category;
        const suggested = suggestedFields(category);
        const fields = (
          <fieldset className="structured-row" key={item.id}>
            <legend className="studio-icon-heading">
              <ContextIcon {...productionContext(item.category || item.name)} />
              Deliverable {index + 1}
            </legend>
            <div className="structured-grid">
              <Text
                label="Deliverable name"
                value={item.name}
                required
                change={(name) => edit({ name })}
              />
              <Text
                label="Deliverable category"
                value={item.category ?? ''}
                change={(category) => edit({ category })}
              />
              <Choice
                label="Function coverage"
                value={item.coverageMode ?? (item.eventId ? 'selected' : '')}
                choices={
                  [
                    ['', 'Not specified'],
                    ['all', 'All booked functions'],
                    ['selected', 'Selected functions'],
                    ['combined', 'Combined coverage'],
                  ] as const
                }
                change={(mode) =>
                  edit({
                    coverageMode: mode || undefined,
                    eventId: undefined,
                    eventIds: undefined,
                  })
                }
              />
              {(item.coverageMode === 'selected' || item.eventId) && (
                <fieldset>
                  <legend>Functions</legend>
                  {scope.events.map((e) => {
                    const ids =
                      item.eventIds ?? (item.eventId ? [item.eventId] : []);
                    return (
                      <label className="block py-1" key={e.id}>
                        <input
                          type="checkbox"
                          checked={ids.includes(e.id)}
                          onChange={(ev) =>
                            edit({
                              eventId: undefined,
                              coverageMode: 'selected',
                              eventIds: ev.target.checked
                                ? [...ids, e.id]
                                : ids.filter((id) => id !== e.id),
                            })
                          }
                        />{' '}
                        {e.name} · {e.date}
                      </label>
                    );
                  })}
                </fieldset>
              )}
            </div>
            <OutputFieldsEditor
              item={category === item.category ? item : { ...item, category }}
              edit={edit}
              compact={compact}
              fields={
                master?.kind === 'deliverable'
                  ? master.fields
                  : compact
                    ? suggested
                    : suggested.concat(
                        specKeys.filter(
                          (key) =>
                            item.specifications[key] !== undefined &&
                            !suggested.includes(key),
                        ),
                      )
              }
            />
            <Section title="Advanced settings · Delivery timeline">
              <DueFields
                due={item.deadline}
                events={scope.events}
                outputs={[]}
                deliverable
                friendly={compact}
                change={(deadline) =>
                  edit({ deadline, timelineOverride: true })
                }
              />
            </Section>
            <SmallButton
              action={() =>
                set({
                  deliverables: dropRow(scope.deliverables, item.id),
                  milestones: scope.milestones.map((entry) =>
                    entry.due.sourceId === item.id
                      ? { ...entry, due: { ...entry.due, sourceId: undefined } }
                      : entry,
                  ),
                })
              }
            >
              Remove deliverable
            </SmallButton>
          </fieldset>
        );
        return compact ? (
          <details
            className="package-deliverable"
            key={item.id}
            open={!originalRows.has(item.id) || undefined}
          >
            <summary>
              {item.name || 'New deliverable'}
              {item.name && ' · ' + item.quantity + ' ' + item.unit}
              {scope.showDeliveryTimelines && (
                <span className="structured-output-timing">
                  {dueText(item.deadline, scope.events, [])}
                </span>
              )}
              {heldIds?.includes(item.id) && (
                <span className="status-chip status-alert ml-2">
                  Review required
                </span>
              )}
            </summary>
            {fields}
          </details>
        ) : (
          fields
        );
      })}
      <CatalogPicker
        label="Add deliverable definition"
        catalog={catalog}
        kind="deliverable"
        choose={add}
      />
      <StarterPicker
        choose={(starter) =>
          set({
            deliverables: [
              ...scope.deliverables,
              { ...emptyOutput(), ...starter, id: uid() },
            ],
          })
        }
      />
      <SmallButton action={() => add()}>Add custom deliverable</SmallButton>
    </Section>
  );
}
