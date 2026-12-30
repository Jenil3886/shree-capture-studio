import {
  discardConfirmation,
  useConfirmation,
} from '../../../app/providers/confirmation';
import { useAccount } from '../../auth/account';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useBlocker } from 'react-router-dom';
import { PhotoPicker } from '../../estimates/components/ProposalFields';
import PackageDeliverables from './PackageDeliverables';
import {
  QuotationSetup,
  type SetupSection,
} from '../../quotations/pages/QuotationSetup';
import ConfirmationDialog from '../../../components/feedback/ConfirmationDialog';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { Button } from '../../../components/ui/controls/Fields';
import {
  Choice,
  Num,
  Paise,
  Section,
  Text,
} from '../../estimates/components/StructuredFields';
import { EventsFields } from '../../estimates/components/StructuredEventFields';
import { ScopeFields } from '../../estimates/components/StructuredScope';
import { QuotationDelivery } from '../../estimates/components/StructuredDeliverableFields';
import {
  Action,
  Dialog,
  DialogActions,
  Panel,
} from '../../../components/ui/ui';
import type { Defaults } from '../../estimates/components/EstimateStandard';
import {
  emptyEvent,
  emptyScope,
  type CatalogEntry,
  type Scope,
} from '../../estimates/structuredEstimate';
import {
  previewPackageDraft,
  type PackageData,
  type PackageDetails,
  type PackageLibrary,
} from '../samplePackages';
import { type EditorSection, editorSections } from '../packageNavigation';
import { usePackageWrite } from '../hooks/usePackageRequests';

function DraftQuotationPreview({
  id,
  data,
  close,
}: {
  id?: string;
  data: PackageData;
  close: () => void;
}) {
  const [result, setResult] = useState<{ url?: string; error?: string }>();
  useEffect(() => {
    const abort = new AbortController();
    let url: string | undefined;
    void previewPackageDraft({ id, data }, abort.signal)
      .then((blob) => {
        if (abort.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setResult({ url });
      })
      .catch((error: Error) => {
        if (!abort.signal.aborted) setResult({ error: error.message });
      });
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, id]);
  return (
    <Dialog
      title="Preview Quotation"
      subtitle="Preview of your unsaved package"
      size="wide"
      onClose={close}
    >
      {result?.url ? (
        <>
          <iframe
            className="sample-preview"
            title="Current package quotation"
            src={result.url}
          />
          <DialogActions>
            <a
              className="btn"
              href={result.url}
              target="_blank"
              rel="noreferrer"
            >
              Open PDF
            </a>
            <a
              className="btn primary"
              href={result.url}
              download={data.name + '.pdf'}
            >
              Download PDF
            </a>
          </DialogActions>
        </>
      ) : result?.error ? (
        <p role="alert" className="text-danger">
          {result.error}
        </p>
      ) : (
        <p role="status">Generating quotation…</p>
      )}
    </Dialog>
  );
}

export function PackageEditor({
  library,
  detail,
  done,
  catalogue,
  owner,
  advanced,
  startSection,
  initialOutput,
  cancelTo,
  initialEvent,
  reviewKind,
}: {
  library: PackageLibrary;
  detail?: PackageDetails;
  done: (id: string) => void;
  catalogue: { items: CatalogEntry[]; defaults?: Defaults };
  owner: boolean;
  advanced: boolean;
  startSection: EditorSection;
  initialOutput?: string;
  cancelTo: string;
  initialEvent?: string;
  reviewKind?: string;
}) {
  const [data, setData] = useState<PackageData>(() =>
    detail?.editableDeliverables
      ? {
          ...detail.data,
          scope: {
            ...detail.data.scope,
            deliverables: detail.editableDeliverables,
          },
        }
      : (detail?.data ?? {
          name: '',
          categoryId: library.categories[0]?.id ?? '',
          duration: '',
          description: '',
          clientNotes: '',
          inheritTax: true,
          exclusions: '',
          coverageDays: 1,
          order: 0,
          showPrice: true,
          visibility: 'private',
          whatsapp: '',
          scope: {
            ...emptyScope(),
            events: [{ ...emptyEvent(), date: '', name: 'Day 01' }],
          },
        }),
  );
  const [section, setSection] = useState(startSection);
  const [explicitConfirmations, setExplicitConfirmations] = useState<string[]>(
    [],
  );
  const form = useRef<HTMLFormElement>(null);
  const [draftPreview, setDraftPreview] = useState<PackageData>();
  const [setup, setSetup] = useState<SetupSection>();
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupDirty, setSetupDirty] = useState(false);
  const confirm = useConfirmation();
  const [cost, setCost] = useState(detail?.costPaise ?? null);
  const { busy, status, write } = usePackageWrite();
  const { notify, settingsLeaveRef } = useAccount();
  const [initial] = useState(() => JSON.stringify([data, cost]));
  const allowLeave = useRef(false);
  const dirty = JSON.stringify([data, cost]) !== initial;
  const [leave, setLeave] = useState<() => void>();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !allowLeave.current &&
      (dirty || busy || setupDirty || setupBusy) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useEffect(() => {
    if (!dirty && !busy && !setupDirty && !setupBusy) return;
    const protect = (event: BeforeUnloadEvent) => event.preventDefault();
    settingsLeaveRef.current = (action) => {
      if (!busy && !setupBusy) setLeave(() => action);
    };
    window.addEventListener('beforeunload', protect);
    return () => {
      settingsLeaveRef.current = null;
      window.removeEventListener('beforeunload', protect);
    };
  }, [busy, dirty, settingsLeaveRef, setupBusy, setupDirty]);
  useEffect(() => {
    if ((busy || setupBusy) && blocker.state === 'blocked') blocker.reset();
  }, [busy, setupBusy, blocker]);
  const patch = (part: Partial<PackageData>) =>
    setData((old) => ({ ...old, ...part }));
  const scope: Scope = {
    ...data.scope,
    events: data.scope.events.map((event) => ({
      ...event,
      date: '',
      start: '',
      end: '',
      venue: '',
    })),
  };
  const inheritTax = data.inheritTax ?? detail?.usesStudioTax ?? true;
  function cleanData(): PackageData {
    return {
      ...data,
      inheritTax,
      scope: {
        ...data.scope,
        events: scope.events.map(
          ({ id, name, coverage, crewRequirements, requirements }) => ({
            id,
            name,
            coverage,
            crewRequirements,
            requirements,
          }),
        ),
      },
    };
  }
  function save(event: FormEvent) {
    event.preventDefault();
    void write(
      '',
      {
        id: detail?.id,
        revision: detail?.revision,
        data: cleanData(),
        ...(owner &&
          explicitConfirmations.length > 0 && {
            confirmDeliveryIds: explicitConfirmations.filter((id) =>
              data.confirmedDeliveryIds?.includes(id),
            ),
          }),
        ...(owner && { costPaise: cost }),
      },
      (id) => {
        allowLeave.current = true;
        notify({ kind: 'success', text: 'Package saved.' });
        done(id);
      },
    );
  }
  const setScope = (change: Partial<Scope>) => {
    setData((current) => {
      const next = { ...current.scope, ...change };
      if (!current.confirmedDeliveryIds?.length || !change.deliverables)
        return { ...current, scope: next };
      const confirmedDeliveryIds = current.confirmedDeliveryIds.filter((id) => {
        const before = current.scope.deliverables.find(
          (item) => item.id === id,
        );
        const after = change.deliverables?.find((item) => item.id === id);
        return (
          before &&
          after &&
          !(before.timelineOverride && after.timelineOverride === false) &&
          before.name === after.name &&
          before.unit === after.unit &&
          before.quantity === after.quantity &&
          before.notes === after.notes &&
          JSON.stringify(before.deadline) === JSON.stringify(after.deadline)
        );
      });
      return { ...current, scope: next, confirmedDeliveryIds };
    });
  };

  function approveDelivery(id: string) {
    const item = scope.deliverables.find((output) => output.id === id);
    if (!owner || !item) return;
    confirm({
      title: 'Confirm delivery timeline?',
      description: item.deadline
        ? 'Use the delivery timeline shown in the editor when quoting this package.'
        : 'Leave the delivery timeline open for agreement with the client.',
      details: [{ label: 'Deliverable', value: item.name }],
      confirmLabel: 'Confirm timeline',
      onConfirm: () => {
        setExplicitConfirmations((current) => [...new Set([...current, id])]);
        setData((current) => ({
          ...current,
          confirmedDeliveryIds: [
            ...new Set([...(current.confirmedDeliveryIds ?? []), id]),
          ],
        }));
      },
    });
  }

  function openSection(id: EditorSection) {
    setSection(id);
    document
      .getElementById('package-editor-' + id)
      ?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    if (startSection === 'details') return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById('package-editor-' + startSection)
        ?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [startSection]);
  function closeSetup() {
    setSetup(undefined);
    setSetupDirty(false);
    setSetupBusy(false);
  }
  return (
    <Panel
      className="package-editor-panel"
      title={detail ? 'Edit ' + detail.data.name : 'New Photography Package'}
    >
      <form
        ref={form}
        className="package-editor stack"
        onSubmit={save}
        onInvalidCapture={(event) => {
          const input = event.target as HTMLElement;
          const parent = input.closest<HTMLElement>('[data-package-section]');
          if (parent)
            setSection(parent.dataset.packageSection as EditorSection);
          let details = input.closest('details');
          while (details) {
            details.open = true;
            details = details.parentElement?.closest('details') ?? null;
          }
        }}
      >
        <nav
          className="package-editor-nav"
          aria-label="Package editor sections"
        >
          {editorSections.map(([id, label]) => (
            <Button
              type="button"
              key={id}
              className="btn"
              aria-current={id === section ? 'step' : undefined}
              aria-controls={'package-editor-' + id}
              onClick={() => openSection(id)}
            >
              {label}
            </Button>
          ))}
        </nav>
        <fieldset className="stack" disabled={busy}>
          <section
            id="package-editor-details"
            aria-label="Package details and photography team"
            data-package-section="details"
            className="package-editor-section stack"
          >
            <h3>Package details</h3>
            {reviewKind === 'coverage' && (
              <p className="text-muted">
                Choose who will provide the service and confirm the equipment,
                or remove that coverage from the event.
              </p>
            )}
            <div className="package-editor-grid">
              <Text
                label="Package name"
                value={data.name}
                change={(name) => patch({ name })}
                required
              />
              <Choice
                label="Category"
                value={data.categoryId}
                choices={library.categories.map(
                  ({ id, name }) => [id, name] as const,
                )}
                change={(categoryId) => patch({ categoryId })}
              />
              <Text
                label="Coverage duration"
                value={data.duration}
                change={(duration) => patch({ duration })}
              />
              <Num
                label="Coverage days"
                min={1}
                value={data.coverageDays}
                change={(coverageDays) => patch({ coverageDays })}
              />
            </div>
            <EventsFields
              sample
              scope={scope}
              set={setScope}
              catalog={catalogue.items}
              initialEvent={initialEvent}
              openFirst={!detail}
            />
            {owner &&
              reviewKind === 'crew' &&
              /traditional videographer is an inferred/i.test(
                data.description,
              ) && (
                <div className="stack">
                  <p className="text-muted">
                    Check who will cover the event. Update the photography team
                    above if needed, then confirm the roles you can provide.
                  </p>
                  <div>
                    <Button
                      type="button"
                      className="btn"
                      onClick={() =>
                        confirm({
                          title: 'Confirm the photography team?',
                          description:
                            'Confirm that the photography and video roles shown match the coverage you can provide.',
                          confirmLabel: 'Confirm team',
                          onConfirm: () =>
                            patch({
                              description: data.description
                                .replace(
                                  /traditional videographer is an inferred[^.!?\n]*[.!?]?(?:\s*Confirm the crew role and payment schedule[.!?]?)?/i,
                                  '',
                                )
                                .trim(),
                              clientNotes:
                                data.clientNotes ??
                                detail?.clientDescription ??
                                '',
                            }),
                        })
                      }
                    >
                      Confirm photography team
                    </Button>
                  </div>
                </div>
              )}
          </section>
          <section
            id="package-editor-deliverables"
            aria-label="Package deliverables"
            data-package-section="deliverables"
            className="package-editor-section stack"
          >
            <h3>Deliverables</h3>
            <QuotationDelivery scope={scope} set={setScope} />
            <PackageDeliverables
              scope={scope}
              set={setScope}
              catalog={catalogue.items}
              excluded={detail?.excludedServices ?? []}
              inherited={detail?.inheritedTimelines ?? []}
              heldIds={detail?.heldDeliverableIds ?? []}

              confirmedIds={data.confirmedDeliveryIds ?? []}
              initialOutput={initialOutput}
              owner={owner}
              approve={approveDelivery}
            />
          </section>
          <section
            id="package-editor-pricing"
            aria-label="Package pricing and terms"
            data-package-section="pricing"
            className="package-editor-section stack"
          >
            <h3>Pricing & terms</h3>
            <div className="package-editor-grid package-editor-pricing">
              <Paise
                label={
                  scope.lines.some(({ state }) => state === 'extra') ||
                  scope.discount.value
                    ? 'Base package price'
                    : 'Package price'
                }
                value={scope.basePaise}
                change={(basePaise) => setScope({ basePaise })}
              />
              {scope.discount.mode === 'percentage' ? (
                <Num
                  label="Discount (%)"
                  optional
                  max={100}
                  scale={100}
                  value={scope.discount.value || undefined}
                  change={(value) =>
                    setScope({
                      discount: { mode: 'percentage', value: value ?? 0 },
                    })
                  }
                />
              ) : (
                <Paise
                  label="Discount (optional)"
                  optional
                  value={scope.discount.value}
                  change={(value) =>
                    setScope({ discount: { mode: 'fixed', value } })
                  }
                />
              )}
              <Text
                label="Client-facing notes (optional)"
                multiline
                value={data.clientNotes ?? detail?.clientDescription ?? ''}
                change={(clientNotes) => patch({ clientNotes })}
              />
            </div>
            <div className="package-editor-defaults">
              <p className="text-sm text-muted">
                Uses Studio quotation defaults.
              </p>
              {owner && (
                <Button
                  type="button"
                  className="btn text-sm"
                  onClick={() => setSetup('defaults')}
                >
                  Manage quotation setup
                </Button>
              )}
            </div>
            <Section title="Advanced Settings" expanded={advanced}>
              <div className="structured-grid">
                <Num
                  label="Display order"
                  value={data.order}
                  change={(order) => patch({ order })}
                />
                <label className="package-check">
                  <input
                    type="checkbox"
                    checked={data.showPrice}
                    onChange={(event) =>
                      patch({ showPrice: event.target.checked })
                    }
                  />
                  Show the price in shared quotations
                </label>
                <label className="package-check">
                  <input
                    type="checkbox"
                    checked={inheritTax}
                    onChange={(event) =>
                      patch({ inheritTax: event.target.checked })
                    }
                  />
                  Use approved Studio tax wording
                </label>
                <label className="package-check">
                  <input
                    type="checkbox"
                    checked={data.customPayment ?? false}
                    onChange={(event) =>
                      patch({ customPayment: event.target.checked })
                    }
                  />
                  Use a custom payment schedule
                </label>
              </div>
              <Text
                label="Travel, accommodation and exclusions"
                multiline
                value={data.exclusions}
                change={(exclusions) => patch({ exclusions })}
              />
              <Section title="Private package notes">
                <Text
                  label="Private notes"
                  multiline
                  value={data.description}
                  change={(description) =>
                    patch({
                      description,
                      clientNotes:
                        data.clientNotes ?? detail?.clientDescription ?? '',
                    })
                  }
                />
              </Section>
              <Section title="Cover photograph and sharing message">
                {data.cover && (
                  <div className="package-cover">
                    <img src={data.cover.jpeg} alt={data.cover.alt} />
                    <Button
                      className="btn"
                      type="button"
                      onClick={() => patch({ cover: undefined })}
                    >
                      Remove cover
                    </Button>
                  </div>
                )}
                {owner && <PhotoPicker add={(cover) => patch({ cover })} />}
                <Text
                  label="WhatsApp message template (optional)"
                  multiline
                  value={data.whatsapp}
                  change={(whatsapp) => patch({ whatsapp })}
                />
                <p className="text-muted">
                  Use {'{name}'} and {'{link}'} to place the package name and
                  share link.
                </p>
              </Section>
              <ScopeFields
                sample
                scope={scope}
                set={setScope}
                inheritTax={inheritTax}
                customPayment={data.customPayment}
                catalog={catalogue.items}
                owner={owner}
                approvedPaymentTerms={catalogue.defaults?.approvedPaymentTerms}
                expandPricing={
                  reviewKind === 'package-tax' || reviewKind === 'price-line'
                }
              />
              {owner && (
                <Section title="Internal costing">
                  <label>
                    <input
                      type="checkbox"
                      checked={cost !== null}
                      onChange={(event) =>
                        setCost(event.target.checked ? 0 : null)
                      }
                    />{' '}
                    Track estimated cost
                  </label>
                  {cost !== null && (
                    <Paise
                      label="Total estimated cost"
                      value={cost}
                      change={setCost}
                    />
                  )}
                </Section>
              )}
            </Section>
          </section>
          {status && (
            <p role="alert" className="text-danger">
              {status}
            </p>
          )}
          <div className="package-editor-footer">
            <small className="text-muted" role="status">
              {dirty ? 'Unsaved changes' : ''}
            </small>
            <Action to={cancelTo}>Cancel</Action>
            {library.pdf && (
              <Button
                type="button"
                className="btn"
                aria-label="Preview Quotation"
                onClick={() => {
                  if (form.current?.reportValidity())
                    setDraftPreview(cleanData());
                }}
              >
                <WorkspaceIcon name="eye" className="size-4" />
                <span>
                  Preview
                  <span className="package-preview-label"> Quotation</span>
                </span>
              </Button>
            )}
            <Button
              className="btn primary"
              type="submit"
              disabled={!library.categories.length || busy}
            >
              {busy ? 'Saving…' : 'Save Package'}
            </Button>
          </div>
        </fieldset>
      </form>
      {draftPreview && (
        <DraftQuotationPreview
          id={detail?.id}
          data={draftPreview}
          close={() => setDraftPreview(undefined)}
        />
      )}
      {setup && (
        <Dialog
          title="Studio quotation setup"
          subtitle="These settings apply to packages and estimates across Studio."
          size="wide"
          onClose={closeSetup}
          dirty={setupDirty}
          busy={setupBusy}
        >
          <QuotationSetup
            section={setup}
            onSection={setSetup}
            catalogue={false}
            onApproved={() => {
              setSetupDirty(false);
              notify({
                kind: 'success',
                text: 'Studio quotation settings approved.',
              });
            }}
            onBusyChange={setSetupBusy}
            onDirtyChange={setSetupDirty}
          />
        </Dialog>
      )}
      {!busy && !setupBusy && (blocker.state === 'blocked' || leave) && (
        <ConfirmationDialog
          options={{
            ...discardConfirmation,
            onConfirm: () => {
              allowLeave.current = true;
              if (leave) leave();
              else blocker.proceed?.();
            },
          }}
          onClose={() => {
            setLeave(undefined);
            if (!allowLeave.current) blocker.reset?.();
          }}
        />
      )}
    </Panel>
  );
}
