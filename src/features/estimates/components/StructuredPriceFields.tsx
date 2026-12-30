import { estimateSteps } from '../../../app/layouts/studioContext';
import { money } from '../../../utils/currency';
import { uid } from '../../../types/model';
import {
  serviceLine,
  units,
  type CatalogEntry,
  type Line,
  type Scope,
} from '../structuredEstimate';
import { reference, changeRow, dropRow } from '../scopeRows';
import {
  Section,
  Paise,
  Text,
  Choice,
  Num,
  SmallButton,
} from './StructuredFields';
import { EventChoice } from './StructuredEventFields';
import { CatalogPicker } from './StructuredCatalogPicker';

export const priceStates = [
  ['included', 'Included in package'],
  ['extra', 'Selected extra'],
  ['optional', 'Optional upgrade'],
] as const;

export function PriceFields({
  scope,
  set,
  catalog,
  owner,
  sample = false,
  inheritTax = false,
  expanded = false,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  owner: boolean;
  sample?: boolean;
  inheritTax?: boolean;
  expanded?: boolean;
}) {
  function add(entry?: CatalogEntry) {
    const service = entry?.value.kind === 'service' ? entry.value : undefined;
    set({
      lines: [
        ...scope.lines,
        {
          id: uid(),
          name: service?.name ?? '',
          state: service ? 'optional' : 'extra',
          quantity: 1,
          unit: service?.unit ?? 'item',
          unitPaise: service?.unitPaise ?? 0,
          ...(service && serviceLine(service)),
          master: entry && reference(entry),
        },
      ],
    });
  }
  const requirements = scope.events.flatMap((event) =>
    event.requirements.map((r) => [r.id, event.name + ' · ' + r.name] as const),
  );
  return (
    <Section
      title={sample ? 'Price adjustments' : 'Pricing and add-ons'}
      {...estimateSteps.pricing}
      expanded={!sample || expanded}
    >
      {!sample && (
        <Paise
          label="Base package"
          value={scope.basePaise}
          change={(basePaise) => set({ basePaise })}
        />
      )}
      {scope.lines.map((line, index) => {
        const edit = (patch: Partial<Line>) =>
          set({ lines: changeRow(scope.lines, line.id, patch) });
        const master = catalog.find(
          (entry) =>
            entry.id === line.master?.id &&
            entry.revision === line.master?.revision,
        )?.value;
        const service = master?.kind === 'service' ? master : undefined;
        return (
          <fieldset className="structured-row" key={line.id}>
            <legend>Price line {index + 1}</legend>
            <details open={line.state !== 'optional'}>
              <summary>
                {line.name || 'New service'} ·{' '}
                {line.state === 'optional'
                  ? 'Optional · excluded from total'
                  : line.state}
              </summary>
              <div className="structured-grid">
                <Text
                  label="Price line name"
                  value={line.name}
                  required
                  change={(name) => edit({ name })}
                />
                <Choice
                  label="Charge treatment"
                  value={line.state}
                  choices={line.onRequest ? [priceStates[2]] : priceStates}
                  change={(state) => edit({ state })}
                />
                <Num
                  label="Billable quantity"
                  value={line.quantity}
                  min={1}
                  max={10000}
                  change={(quantity) => edit({ quantity: quantity ?? 0 })}
                />
                {!!service?.variants.length && (
                  <Choice
                    label="Service variant"
                    value={line.variantId ?? ''}
                    choices={[
                      ['', 'Base service'],
                      ...service.variants.map(
                        (entry) => [entry.id, entry.name] as const,
                      ),
                    ]}
                    change={(key) => {
                      const selected = service.variants.find(
                        (entry) => entry.id === key,
                      );
                      edit({
                        ...serviceLine(service, selected),
                        state:
                          selected?.onRequest ||
                          (!selected && service.onRequest)
                            ? 'optional'
                            : line.state,
                        overrideReason: undefined,
                      });
                    }}
                  />
                )}
                {line.onRequest ? (
                  <p>Price on request</p>
                ) : !line.master || owner ? (
                  <>
                    <Choice
                      label="Billing unit"
                      value={line.unit}
                      choices={[...new Set([...units, line.unit])]}
                      change={(unit) => edit({ unit })}
                    />
                    <Paise
                      label="Unit price"
                      value={line.unitPaise}
                      change={(unitPaise) => edit({ unitPaise })}
                    />
                  </>
                ) : (
                  <p>
                    {money(line.unitPaise / 100)} / {line.unit}
                  </p>
                )}
                {!!line.master && owner && !line.onRequest && (
                  <Text
                    label="Override reason"
                    value={line.overrideReason ?? ''}
                    change={(overrideReason) =>
                      edit({ overrideReason: overrideReason || undefined })
                    }
                  />
                )}
                <Text
                  label="Client-facing service description"
                  value={line.description ?? ''}
                  change={(description) => edit({ description })}
                />
                <Text
                  label="Specifications"
                  value={line.details ?? ''}
                  change={(details) => edit({ details })}
                />
                <Text
                  label="Service duration"
                  value={line.duration ?? ''}
                  change={(duration) => edit({ duration })}
                />
                <EventChoice
                  value={line.eventId}
                  change={(eventId) => edit({ eventId })}
                  events={scope.events}
                />
                {requirements.length > 0 && (
                  <Choice
                    label="Linked requirement"
                    value={line.requirementId ?? ''}
                    choices={[['', 'None'], ...requirements]}
                    change={(id) => edit({ requirementId: id || undefined })}
                  />
                )}
              </div>
              <SmallButton
                action={() => set({ lines: dropRow(scope.lines, line.id) })}
              >
                Remove price line
              </SmallButton>
            </details>
          </fieldset>
        );
      })}
      <CatalogPicker
        label="Add catalogue price line"
        catalog={catalog}
        kind="service"
        choose={add}
      />
      <SmallButton action={() => add()}>Add custom price line</SmallButton>
      <div className="structured-grid">
        <Choice
          label="Discount basis"
          value={scope.discount.mode}
          choices={['fixed', 'percentage']}
          change={(mode) => set({ discount: { mode, value: 0 } })}
        />
        {!sample &&
          (scope.discount.mode === 'fixed' ? (
            <Paise
              label="Fixed discount"
              value={scope.discount.value}
              change={(value) => set({ discount: { mode: 'fixed', value } })}
            />
          ) : (
            <Num
              label="Discount (%)"
              value={scope.discount.value}
              scale={100}
              max={100}
              change={(value) =>
                set({ discount: { mode: 'percentage', value: value ?? 0 } })
              }
            />
          ))}
        {!inheritTax && (
          <Choice
            label="Tax treatment"
            value={scope.tax.treatment}
            choices={[
              ['inactive', 'Inactive'],
              ['pending', 'Pending approval'],
            ]}
            change={(treatment) => set({ tax: { ...scope.tax, treatment } })}
          />
        )}
        {!inheritTax && (sample || scope.tax.treatment === 'pending') && (
          <Text
            label={
              scope.tax.treatment === 'pending'
                ? 'Tax review note'
                : 'Tax wording (optional)'
            }
            value={scope.tax.note}
            change={(note) => set({ tax: { ...scope.tax, note } })}
          />
        )}
      </div>
    </Section>
  );
}
