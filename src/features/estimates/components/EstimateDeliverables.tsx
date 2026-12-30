import { useLayoutEffect, useRef, useState } from 'react';
import { uid, type DeliverableSelection } from '../../../types/model';
import {
  deliverableSummary,
  hasQuantity,
  newDeliverable,
} from '../../packages/deliverables';
import { numericDraftError } from '../../../utils/numericInput';
import { discardConfirmation, useConfirmation } from '../../../app/providers/confirmation';
import { Button, Input } from '../../../components/ui/controls/Fields';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import { EstimateRowActions } from './EstimateRowActions';
import { Field } from '../../../components/ui/ui';

export type DeliverableEdit = {
  item?: DeliverableSelection;
  insertAt?: number;
};

const catalogue = [
  { group: 'Photography', kinds: ['Edited Photos'] },
  {
    group: 'Films',
    kinds: [
      'Highlight Film',
      'Full Video',
      'Short Video',
      'Wedding Cinematic Film',
    ],
  },
  { group: 'Reels', kinds: ['Reels'] },
  { group: 'Albums', kinds: ['Photo Album'] },
  { group: 'Other services', kinds: ['Raw Data'] },
] as const;

const maxDeliverables = 50;

function duplicateKey(name: string) {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/^row data$/, 'raw data');
}

export function EstimateDeliverables({
  value,
  onChange,
  draft,
  onDraft,
  errors,
}: {
  value: DeliverableSelection[];
  onChange: (items: DeliverableSelection[]) => void;
  draft?: DeliverableEdit;
  onDraft: (draft?: DeliverableEdit) => void;
  errors: Record<string, string>;
}) {
  const confirm = useConfirmation();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<{
    field: 'name' | 'quantity' | 'details';
    message: string;
  }>();
  const [status, setStatus] = useState('');
  const addButton = useRef<HTMLButtonElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const item = draft?.item;
  const itemId = item?.id;
  useLayoutEffect(() => {
    if (itemId) detailHeading.current?.focus();
  }, [itemId]);

  function open(next: DeliverableEdit) {
    setQuery('');
    setError(undefined);
    setStatus('');
    onDraft(next);
  }
  function close() {
    onDraft(undefined);
    setError(undefined);
    requestAnimationFrame(() => addButton.current?.focus());
  }
  function cancel() {
    const unchanged = item && value.find((row) => row.id === item.id) === item;
    if (!item || unchanged) close();
    else
      confirm({
        ...discardConfirmation,
        title: 'Discard changes to this deliverable?',
        description:
          'The deliverable list in your estimate draft will stay as it was.',
        onConfirm: close,
      });
  }
  function save() {
    if (!item || !draft) return;
    const entry = { ...item };
    if (entry.kind === 'Custom') {
      entry.name = entry.name?.trim();
      const name = duplicateKey(entry.name ?? '');
      const duplicate = value.some(
        (row) =>
          row.id !== entry.id &&
          ((row.kind === 'Custom' && duplicateKey(row.name ?? '') === name) ||
            (row.kind === 'Raw Data' && name === 'raw data')),
      );
      if (!name || duplicate) {
        setError({
          field: 'name',
          message: name
            ? 'Use a different name to distinguish this deliverable.'
            : 'Enter a deliverable name.',
        });
        document.getElementById('deliverable-name')?.focus();
        return;
      }
    }
    if (hasQuantity(entry.kind)) {
      entry.quantity = entry.quantity?.trim() || '1';
      const message = numericDraftError(entry.quantity, { min: 1 });
      if (message) {
        setError({ field: 'quantity', message });
        document.getElementById('deliverable-quantity')?.focus();
        return;
      }
    }
    if (
      entry.kind === 'Raw Data' &&
      value.some(
        (row) =>
          row.kind === 'Custom' && duplicateKey(row.name ?? '') === 'raw data',
      )
    ) {
      setError({
        field: 'details',
        message: 'Raw data is already included as a custom deliverable.',
      });
      return;
    }
    if (deliverableSummary(entry).length > 300) {
      setError({
        field: 'details',
        message: 'Shorten the description to 300 characters or fewer.',
      });
      return;
    }
    const next = [...value];
    if (draft.insertAt !== undefined) next.splice(draft.insertAt, 0, entry);
    else {
      const index = next.findIndex((row) => row.id === entry.id);
      if (index === -1) return;
      next[index] = entry;
    }
    onChange(next);
    setStatus(
      deliverableSummary(entry) +
        (draft.insertAt === undefined
          ? ' updated in the draft.'
          : ' added to the draft.'),
    );
    close();
  }
  function update(key: keyof DeliverableSelection, value: string) {
    if (!item) return;
    setError(undefined);
    onDraft({
      ...draft,
      item: {
        ...item,
        [key]: key === 'resolution' && !value ? undefined : value,
        ...(['duration', 'resolution', 'functionCoverage'].includes(key) && {
          specificationsConfirmed: true,
        }),
      },
    });
  }
  function textField(
    key: keyof DeliverableSelection,
    label: string,
    placeholder?: string,
  ) {
    return (
      <Field
        label={label}
        error={
          key === 'name' && error?.field === 'name' ? error.message : undefined
        }
      >
        <Input
          id={key === 'name' ? 'deliverable-name' : undefined}
          maxLength={key === 'name' ? 300 : 160}
          value={String(item?.[key] ?? '')}
          placeholder={placeholder}
          onChange={(event) => update(key, event.target.value)}
        />
      </Field>
    );
  }

  const search = query.trim().toLowerCase();
  const groups = catalogue
    .map(({ group, kinds }) => ({
      group,
      kinds: kinds.filter((kind) =>
        (group + ' ' + kind).toLowerCase().includes(search),
      ),
    }))
    .filter(({ kinds }) => kinds.length);
  const isFilm =
    item &&
    [
      'Highlight Film',
      'Short Video',
      'Wedding Cinematic Film',
      'Full Video',
      'Reels',
    ].includes(item.kind);
  return (
    <div className="estimate-deliverables-list">
      <p className="estimate-save-status" role="status">
        {status}
      </p>
      {!draft && (
        <>
          {value.length ? (
            <ul
              className="estimate-selected-list"
              aria-label="Selected deliverables"
            >
              {value.map((row, index) => {
                const label =
                  row.kind === 'Custom'
                    ? row.name || 'Unnamed custom deliverable'
                    : row.kind;
                return (
                  <li
                    key={row.id}
                    className="builder-event-card"
                    id={'deliverable-' + index}
                    tabIndex={-1}
                  >
                    <div className="min-w-0 break-words">
                      <strong>{deliverableSummary(row) || label}</strong>
                      {row.kind === 'Custom' && (
                        <small className="block text-muted">
                          Custom deliverable
                        </small>
                      )}
                      {errors['deliverable-' + index] && (
                        <p className="text-danger" role="alert">
                          {errors['deliverable-' + index]}
                        </p>
                      )}
                    </div>
                    <EstimateRowActions
                      label={label}
                      first={index === 0}
                      last={index === value.length - 1}
                      canDuplicate={value.length < maxDeliverables}
                      onEdit={() => open({ item: row })}
                      onDuplicate={() =>
                        open({
                          insertAt: index + 1,
                          item: {
                            id: uid(),
                            kind: 'Custom',
                            name:
                              (deliverableSummary(row) || label).slice(0, 293) +
                              ' (copy)',
                          },
                        })
                      }
                      onMove={(by) => {
                        const next = [...value];
                        next.splice(index, 1);
                        next.splice(index + by, 0, row);
                        onChange(next);
                      }}
                      onRemove={() =>
                        confirm({
                          ...discardConfirmation,
                          title: 'Remove ' + label + '?',
                          description:
                            'This removes the deliverable from this estimate draft.',
                          confirmLabel: 'Remove deliverable',
                          onConfirm: () => {
                            onChange(
                              value.filter((entry) => entry.id !== row.id),
                            );
                            setStatus(label + ' removed from the draft.');
                            requestAnimationFrame(() =>
                              addButton.current?.focus(),
                            );
                          },
                        })
                      }
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="estimate-empty">
              <h3>No deliverables added</h3>
              <p>
                Choose what the client will receive, or leave this section
                empty.
              </p>
            </div>
          )}
          <Button
            ref={addButton}
            type="button"
            className={value.length ? 'btn' : 'btn primary'}
            disabled={value.length >= maxDeliverables}
            onClick={() => open({ insertAt: value.length })}
          >
            Add Deliverable
          </Button>
        </>
      )}
      {draft && !item && (
        <section
          className="estimate-item-editor"
          aria-label="Deliverable catalogue"
        >
          <Field label="Search deliverables">
            <Input
              value={query}
              placeholder="Search by name or category"
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
            />
          </Field>
          <div className="deliverable-catalogue">
            {groups.map(({ group, kinds }) => (
              <section key={group}>
                <h3>{group}</h3>
                {kinds.map((kind) => {
                  const included = value.some((row) => row.kind === kind);
                  return (
                    <Button
                      key={kind}
                      type="button"
                      disabled={included}
                      onClick={() =>
                        open({ ...draft, item: newDeliverable(kind, uid()) })
                      }
                    >
                      {kind}
                      {included && ' · Added'}
                    </Button>
                  );
                })}
              </section>
            ))}
          </div>
          {!groups.length && (
            <p role="status" className="text-sm text-muted">
              No catalogue items match your search.
            </p>
          )}
          <div
            className="actions estimate-inline-actions"
            id="deliverable-editor-actions"
            tabIndex={-1}
          >
            <Button type="button" onClick={cancel}>
              Cancel
            </Button>
            <Button
              type="button"
              className="btn primary"
              onClick={() =>
                open({
                  ...draft,
                  item: { id: uid(), kind: 'Custom', name: query.trim() },
                })
              }
            >
              Create Custom Deliverable
            </Button>
          </div>
        </section>
      )}
      {item && (
        <section
          className="estimate-item-editor"
          aria-label="Deliverable details"
        >
          <div>
            <h3 className="font-semibold" ref={detailHeading} tabIndex={-1}>
              {item.kind === 'Custom' ? 'Custom deliverable' : item.kind}
            </h3>
            {draft.insertAt !== undefined && item.name?.endsWith(' (copy)') && (
              <p className="text-sm text-muted">
                This copy is a custom line. Edit its name and specifications as
                needed.
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {item.kind === 'Custom' &&
              textField(
                'name',
                'Deliverable name',
                'e.g. Private online gallery',
              )}
            {hasQuantity(item.kind) && (
              <Field
                label="Quantity"
                error={error?.field === 'quantity' ? error.message : undefined}
              >
                <NumberInput
                  id="deliverable-quantity"
                  min={1}
                  aria-label={item.kind + ' quantity'}
                  value={item.quantity ?? '1'}
                  onChange={(event) => update('quantity', event.target.value)}
                />
              </Field>
            )}
            {item.kind === 'Edited Photos' &&
              textField('photoCount', 'Photo count (optional)', 'e.g. 300–400')}
            {item.kind === 'Photo Album' && (
              <>
                {textField(
                  'size',
                  'Album size (optional)',
                  'e.g. 12×18 inches',
                )}
                {textField('pages', 'Page count (optional)', 'e.g. 40')}
              </>
            )}
            {item.kind === 'Full Video' &&
              textField(
                'functionCoverage',
                'Function coverage (optional)',
                'e.g. Reception',
              )}
            {isFilm &&
              item.kind !== 'Full Video' &&
              textField('duration', 'Duration (optional)', 'e.g. 3 minutes')}
            {isFilm && (
              <Field label="Resolution (optional)">
                <select
                  className="input w-full"
                  value={item.resolution ?? ''}
                  onChange={(event) => update('resolution', event.target.value)}
                >
                  <option value="">Not specified</option>
                  <option>Full HD</option>
                  <option>4K</option>
                </select>
              </Field>
            )}
          </div>
          <div
            className="actions estimate-inline-actions"
            id="deliverable-editor-actions"
            tabIndex={-1}
          >
            {error?.field === 'details' && (
              <p className="text-sm text-danger" role="alert">
                {error.message}
              </p>
            )}
            <Button type="button" onClick={cancel}>
              Cancel deliverable
            </Button>
            <Button type="button" className="btn primary" onClick={save}>
              {draft.insertAt === undefined
                ? 'Save Changes'
                : 'Save Deliverable'}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
