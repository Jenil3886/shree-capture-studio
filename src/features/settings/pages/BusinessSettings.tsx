import BrandFields from './BrandFields';
import {
  BusinessIdentityFields,
  ContactPolicyFields,
  DocumentIdentityFields,
} from './BusinessProfileFields';
import BusinessContactFields from './BusinessContactFields';
import { hasEditableContactShape, validContact } from './businessContact';
import { ContextIcon } from '../../../components/ui/ContextIcon';
import SettingsFooter from './SettingsFooter';
import { useRef, useState } from 'react';
import {
  Input,
  Textarea,
  Button,
} from '../../../components/ui/controls/Fields';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import { numericDraftError } from '../../../utils/numericInput';
import { uid, type Settings } from '../../../types/model';
import { useStudio } from '../../../store/store';
import { DeliverablesEditor } from '../../packages/components/DeliverablesEditor';
import { Field, Action } from '../../../components/ui/ui';
import { usePendingSettings } from './usePendingSettings';

export default function BusinessSettings({
  category,
  title,
}: {
  category: string;
  title: string;
}) {
  const { data, run, saving, refresh, centralizedBusinessSettings } =
    useStudio();
  const [uploading, setUploading] = useState(false);
  const [patch, update] = useState<Partial<Settings>>({});
  const [packagePrices, setPackagePrices] = useState<Record<string, string>>(
    {},
  );
  const draft = { ...data.settings, ...patch };
  const centralizedCategory = ['details', 'business', 'branding'].includes(
    category,
  );
  const contact = hasEditableContactShape(draft.businessContact)
    ? draft.businessContact
    : undefined;
  const unavailable = !centralizedCategory
    ? undefined
    : centralizedBusinessSettings !== true
      ? 'Backend update required'
      : !contact
        ? 'Unable to load business contact information'
        : undefined;
  // Compare effective values, ignoring cleared optional validity and removed package drafts.
  const settings = {
    ...draft,
    quotationValidityDays: draft.quotationValidityDays ?? undefined,
  };
  const invalidPrice =
    category === 'packages' &&
    draft.packages.some((p) => {
      const price = packagePrices[p.id];
      return (
        price !== undefined &&
        (!price || !!numericDraftError(price, { decimals: 2 }))
      );
    });
  if (category === 'packages') {
    settings.packages = draft.packages.map((p) => ({
      ...p,
      price: Number(packagePrices[p.id] ?? p.price),
    }));
  }
  const dirty =
    invalidPrice ||
    JSON.stringify(settings) !==
      JSON.stringify({
        ...data.settings,
        quotationValidityDays: data.settings.quotationValidityDays ?? undefined,
      });
  const valid =
    !unavailable &&
    (category === 'business'
      ? hasEditableContactShape(draft.businessContact) &&
        validContact(draft.businessContact)
      : category === 'packages'
        ? !invalidPrice && draft.packages.every((p) => p.name.trim())
        : category === 'branding'
          ? true
          : category === 'details'
            ? !!draft.name.trim()
            : [
                draft.estimatePrefix,
                draft.orderPrefix,
                draft.receiptPrefix,
                draft.billPrefix,
              ].every((v) => v?.trim()) &&
              (settings.quotationValidityDays === undefined ||
                (Number.isInteger(settings.quotationValidityDays) &&
                  settings.quotationValidityDays >= 1 &&
                  settings.quotationValidityDays <= 365)));
  function reset() {
    update({});
    setPackagePrices({});
  }
  const formRef = useRef<HTMLFormElement>(null);
  const state = usePendingSettings({
    formRef,
    preparing: uploading,
    dirty,
    valid,
    discard: reset,
    success: title + ' saved.',
    async persist() {
      if (!(await run({ type: 'settings.save', settings })))
        throw Error('Save could not be confirmed. Please retry.');
      reset();
    },
  });
  function set(fields: Partial<Settings>) {
    update((prev) => ({ ...prev, ...fields }));
    state.clear();
  }
  if (unavailable)
    return (
      <section className="settings-notice stack" role="alert">
        <strong>{unavailable}</strong>
        <p>
          {centralizedBusinessSettings
            ? 'Studio could not open the saved contact information.'
            : 'Start the current backend, then check again.'}
        </p>
        <Button type="button" className="btn self-start" onClick={refresh}>
          Check again
        </Button>
      </section>
    );
  return (
    <form
      id="settings"
      className="stack"
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        if (!saving) void state.save();
      }}
    >
      <fieldset
        className="grid min-w-0 gap-4"
        disabled={saving || state.saving}
      >
        {category === 'business' && contact && (
          <>
            <BusinessContactFields
              contact={contact}
              change={(businessContact) => set({ businessContact })}
            />
            <ContactPolicyFields
              contact={contact}
              profile={draft.businessProfile ?? {}}
              set={set}
            />
          </>
        )}
        {category === 'details' && (
          <BusinessIdentityFields draft={draft} set={set} />
        )}
        {category === 'branding' && (
          <BrandFields draft={draft} set={set} onUploading={setUploading} />
        )}
        {category === 'documents' && (
          <>
            {' '}
            <div className="grid gap-4 md:grid-cols-2">
              {(
                [
                  ['estimatePrefix', 'Estimate Prefix'],
                  ['orderPrefix', 'Order Form Prefix'],
                  ['receiptPrefix', 'Receipt Prefix'],
                  ['billPrefix', 'Final Bill Prefix'],
                ] as const
              ).map(([key, label]) => (
                <Field label={label} key={key}>
                  <Input
                    required
                    maxLength={32}
                    value={draft[key] ?? ''}
                    onChange={(e) => set({ [key]: e.target.value })}
                  />
                </Field>
              ))}
            </div>
            <DocumentIdentityFields
              draft={draft}
              set={set}
              canUseBusinessDetails={
                centralizedBusinessSettings === true && !!contact
              }
            />
            <Field label="Quotation validity (days, optional)">
              <NumberInput
                min={1}
                max={365}
                placeholder="Not set"
                value={draft.quotationValidityDays?.toString() ?? ''}
                onChange={(e) =>
                  set({
                    quotationValidityDays: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
              />
            </Field>
            <Field label="Default Estimate & Order Terms">
              <Textarea
                value={draft.terms}
                onChange={(e) => set({ terms: e.target.value })}
              />
            </Field>
          </>
        )}
        {category === 'packages' && (
          <div className="stack">
            <div className="actions">
              <Button
                type="button"
                className="btn"
                onClick={() =>
                  set({
                    packages: [
                      ...draft.packages,
                      { id: uid(), name: '', price: 0 },
                    ],
                  })
                }
              >
                Add Package
              </Button>
            </div>
            {!draft.packages.length && (
              <div className="rounded-lg bg-surface-muted p-5 text-sm">
                <strong>No packages yet</strong>
                <p className="mt-1 text-muted">
                  Add a package to reuse pricing and deliverables in new
                  estimates.
                </p>
              </div>
            )}
            {draft.packages.map((p) => (
              <section
                className="panel context-panel grid items-end gap-3 sm:grid-cols-2"
                data-tone="amber"
                key={p.id}
              >
                <h3 className="studio-icon-heading sm:col-span-full">
                  <ContextIcon icon="package" />
                  {p.name || 'New package'}
                </h3>
                <Field label="Package name">
                  <Input
                    required
                    value={p.name}
                    onChange={(e) =>
                      set({
                        packages: draft.packages.map((x) =>
                          x.id === p.id ? { ...p, name: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Field label="Package price (₹)">
                  <NumberInput
                    required
                    decimals={2}
                    value={packagePrices[p.id] ?? String(p.price)}
                    onChange={(event) => {
                      const value = event.target.value;

                      setPackagePrices((prices) => ({
                        ...prices,
                        [p.id]: value,
                      }));
                      state.clear();
                    }}
                  />
                </Field>
                <div className="sm:col-span-full">
                  <DeliverablesEditor
                    value={p.deliverableSelections ?? []}
                    onChange={(items) =>
                      set({
                        packages: draft.packages.map((x) =>
                          x.id === p.id
                            ? { ...p, deliverableSelections: items }
                            : x,
                        ),
                      })
                    }
                  />
                </div>
                {data.settings.packages.some((x) => x.id === p.id) && (
                  <Action to={'/estimates/new?package=' + p.id}>
                    Use in New Estimate
                  </Action>
                )}
                <Button
                  type="button"
                  className="btn"
                  destructive
                  onClick={() =>
                    set({
                      packages: draft.packages.filter((x) => x.id !== p.id),
                    })
                  }
                >
                  Remove
                </Button>
              </section>
            ))}
          </div>
        )}
      </fieldset>
      <SettingsFooter state={state} label={'Save ' + title} />
    </form>
  );
}
