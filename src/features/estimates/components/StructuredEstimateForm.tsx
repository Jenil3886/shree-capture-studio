import { ClientPicker } from '../../sales/sales';
import {
  discardConfirmation,
  useConfirmation,
} from '../../../app/providers/confirmation';
import { DefaultsSummary, type Defaults } from './EstimateStandard';
import { estimateSteps } from '../../../app/layouts/studioContext';
import type { EstimateRecovery, EstimateSnapshot } from '../estimateDraft';
import { useEstimateCheckpoint } from '../useEstimateCheckpoint';
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/ui/controls/Fields';
import { Action, Heading, Panel } from '../../../components/ui/ui';
import { CatalogPicker } from './StructuredCatalogPicker';
import { CommercialSummary } from './StructuredCommercialSummary';
import { ScopeFields } from './StructuredScope';
import { Section, SmallButton, Text } from './StructuredFields';
import { reference } from '../scopeRows';
import { uid, type Client } from '../../../types/model';
import { useStudio } from '../../../store/store';
import {
  copyScope,
  emptyEvent,
  emptyScope,
  defaultMilestones,
  structuredRequest,
  type CatalogEntry,
  type Estimate,
  type Result,
  type Totals,
  type Version,
} from '../structuredEstimate';
import {
  Outline,
  DeliverableOutline,
  PolicyOutline,
  DraftSummary,
} from './StructuredEstimateOutline';

const DraftScopeFields = memo(ScopeFields);

export function EstimateForm({
  saved,
  sample,
  expectedRevision,
  draftKey,
  resetDraft,
  recovery,
  defaults,
  catalog,
}: {
  saved?: Version;
  sample?: { estimate: Estimate; source: { id: string; version: number } };
  expectedRevision?: number;
  draftKey: string;
  resetDraft: (reload?: boolean) => void;
  recovery?: EstimateRecovery;
  defaults: Defaults;
  catalog: CatalogEntry[];
}) {
  const confirm = useConfirmation();
  const { data, role, refresh, estimateDrafts, draftOwner, verified } =
    useStudio();
  const [local] = useState(() => estimateDrafts.get(draftKey));
  const [recovered] = useState(() =>
    local &&
    (!recovery || local.unsent || local.checkpointBase === recovery.revision)
      ? local
      : recovery?.snapshot,
  );
  const diverged = !!(
    recovery &&
    local?.unsent &&
    local.checkpointBase !== recovery.revision
  );
  const { persist, phase } = useEstimateCheckpoint(
    draftOwner,
    draftKey,
    recovery,
    diverged,
  );
  const baseToken = useRef(
    diverged ? (local?.checkpointBase ?? null) : (recovery?.revision ?? null),
  );
  const [checkpointAttempt, retryCheckpoint] = useState(0);
  const [headRevision] = useState(
    () => recovered?.expectedRevision ?? expectedRevision ?? 0,
  );
  const [params] = useSearchParams();
  const lead = data.leads.find((item) => item.id === params.get('lead'));
  const clientId =
    saved?.client.id ?? lead?.clientId ?? params.get('client') ?? '';
  const [useClient, setUseClient] = useState(recovered?.clientId ?? clientId);

  const [client, setClient] = useState<Omit<Client, 'id'>>(() => {
    if (recovered) return recovered.client;
    const item =
      saved?.client ?? data.clients.find((entry) => entry.id === clientId);
    return {
      name: item?.name ?? '',
      phone: item?.phone ?? '',
      couple: item?.couple ?? '',
      address: item?.address ?? '',
    };
  });
  const [estimate, setEstimate] = useState<Estimate>(
    () =>
      recovered?.estimate ??
      sample?.estimate ??
      (saved
        ? { ...saved.estimate, change: '' }
        : {
            ...emptyScope(),
            milestones: defaultMilestones(defaults.approvedPaymentTerms),

            title: lead?.shoot?.category ?? '',
            change: '',
            events: [
              {
                ...emptyEvent(),
                name: lead?.shoot?.category ?? '',
                date: lead?.shoot?.date || emptyEvent().date,
                venue: lead?.shoot?.city ?? '',
              },
            ],
          }),
  );
  const [selectedPackage, setSelectedPackage] = useState<CatalogEntry>();
  const [totals, setTotals] = useState<Totals | undefined>(
    recovered ? undefined : saved?.totals,
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const write = useRef(local?.request);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [initial] = useState(() => ({ client, useClient, estimate }));
  const changed =
    client !== initial.client ||
    estimate !== initial.estimate ||
    useClient !== initial.useClient;
  const dirty = !!recovered || changed;
  const sourceVersion = recovered?.sourceVersion ?? saved?.version;
  const draft = useMemo<EstimateSnapshot>(
    () => ({
      client,
      clientId: useClient,
      estimate,
      expectedRevision: headRevision,
      sourceVersion,
    }),
    [client, useClient, estimate, headRevision, sourceVersion],
  );
  const [acknowledged, acknowledge] = useState(() =>
    recovered && !local?.unsent ? draft : undefined,
  );
  const unsent = dirty && acknowledged !== draft;
  useEffect(() => {
    if (!dirty) return;
    estimateDrafts.delete(draftKey);
    estimateDrafts.set(draftKey, {
      ...draft,
      checkpointBase: baseToken.current,
      unsent,
      submitId: changed ? undefined : recovered?.submitId,
      request: write.current,
    });
    if (estimateDrafts.size > 12) {
      const acknowledgedDraft = Array.from(estimateDrafts).find(
        ([key, entry]) => key !== draftKey && !entry.unsent,
      );
      if (acknowledgedDraft) estimateDrafts.delete(acknowledgedDraft[0]);
    }
  }, [dirty, draft, draftKey, estimateDrafts, unsent, changed, recovered]);

  useEffect(() => {
    if (!unsent || !verified || busy || !recovery || diverged) return;
    const timer = window.setTimeout(() => {
      void persist(draft)
        .then((token) => {
          baseToken.current = token;
          const current = estimateDrafts.get(draftKey);
          if (
            current?.estimate === draft.estimate &&
            current.client === draft.client
          )
            estimateDrafts.set(draftKey, {
              ...current,
              checkpointBase: token,
              unsent: false,
            });
          if (mounted.current) acknowledge(draft);
        })
        .catch(() => {
          // The controller reports the failure and retains the proposed token.
        });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [
    draft,
    draftKey,
    estimateDrafts,
    unsent,
    verified,
    busy,
    recovery,
    diverged,
    persist,
    checkpointAttempt,
  ]);

  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);

  const navigate = useNavigate();
  const previewScope = useDeferredValue(estimate);
  const patch = useCallback((fields: Partial<Estimate>) => {
    setEstimate((current) => ({ ...current, ...fields }));
    setTotals(undefined);
    setError('');
  }, []);
  async function submit(save: boolean) {
    if (inFlight.current) return;
    inFlight.current = true;
    setError('');
    setBusy(true);
    try {
      if (save) {
        const body = {
          id: saved?.quoteId,
          revision: headRevision,
          basedOn: sourceVersion,
          sourcePackage: sample?.source,
          clientId: useClient || undefined,
          leadId: saved ? undefined : lead?.id,
          client,
          estimate,
        };
        const digest = JSON.stringify(body);
        if (write.current?.digest !== digest)
          write.current = {
            digest,
            key: (!changed && recovered?.submitId) || uid(),
          };
        const requestId = write.current.key;
        const revision = await persist({ ...draft, submitId: requestId });
        baseToken.current = revision;
        if (mounted.current) acknowledge(draft);
        const submitted = {
          ...draft,
          checkpointBase: revision,
          unsent: !revision,
          submitId: requestId,
          request: write.current,
        };
        estimateDrafts.set(draftKey, submitted);
        const result = await structuredRequest<Result>('versions', {
          ...body,
          requestId,
          ...(recovery &&
            revision &&
            draftOwner && {
              draft: { owner: draftOwner, scope: draftKey, revision },
            }),
        });
        if (estimateDrafts.get(draftKey)?.request?.key === requestId)
          estimateDrafts.delete(draftKey);
        refresh();
        if (!mounted.current) return;
        navigate(
          '/estimates/structured/' + result.id + '?version=' + result.version,
        );
      } else {
        const {
          events,
          deliverables,
          basePaise,
          lines,
          discount,
          tax,
          milestones,
          clauses,
        } = estimate;
        setTotals(
          await structuredRequest<Totals>('calculate', {
            events,
            deliverables,
            basePaise,
            lines,
            discount,
            tax,
            milestones,
            clauses,
          }),
        );
      }
    } catch (error) {
      setError(
        error instanceof TypeError
          ? 'Connection lost. Your draft is still here. Retry the same action when online.'
          : (error as Error).message,
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function discard() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await persist(null);
      estimateDrafts.delete(draftKey);
      resetDraft(true);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const draftStatus = !verified
    ? 'Offline. Unsent changes are kept in this tab. Leave it open to sync.'
    : phase === 'conflict'
      ? 'The saved draft changed in another tab. Your edits are still here.'
      : phase === 'failed'
        ? 'Draft save failed. Your edits are still here.'
        : phase === 'saving'
          ? 'Saving draft…'
          : unsent
            ? 'Unsaved changes'
            : 'Draft saved to Studio';
  const template =
    selectedPackage?.value.kind === 'package'
      ? selectedPackage.value
      : undefined;
  return (
    <>
      <Heading
        title={
          saved ? 'Revise Structured Estimate' : 'Create Structured Estimate'
        }
        eyebrow={saved?.number || 'Estimate authoring'}
        actions={
          <Action
            to={saved ? '/estimates/structured/' + saved.quoteId : '/estimates'}
          >
            Cancel
          </Action>
        }
      />
      {(dirty || (recovery && !recovery.completed)) && (
        <div className="structured-draft-note">
          <p role="status">
            {recovered ? 'Draft recovered. ' : ''}
            {recovery
              ? dirty
                ? draftStatus
                : 'Draft autosave is ready.'
              : 'Edits are kept while this Studio workspace is open.'}
          </p>
          {sourceVersion && sourceVersion !== saved?.version && (
            <p>Draft based on revision {sourceVersion}.</p>
          )}
          {phase === 'failed' && verified && (
            <Button
              type="button"
              className="btn"
              onClick={() => retryCheckpoint((n) => n + 1)}
            >
              Retry draft save
            </Button>
          )}
          {phase === 'conflict' ? (
            <Button
              type="button"
              className="btn"
              onClick={() =>
                confirm({
                  ...discardConfirmation,
                  title: 'Load the saved draft?',
                  description:
                    'This replaces unsaved edits in this tab with the saved draft.',
                  confirmLabel: 'Load saved draft',
                  onConfirm: () => {
                    estimateDrafts.delete(draftKey);
                    resetDraft(true);
                  },
                })
              }
            >
              Load saved draft
            </Button>
          ) : (
            dirty && (
              <Button
                type="button"
                className="btn"
                disabled={busy || !verified}
                onClick={() => void discard()}
              >
                Discard draft
              </Button>
            )
          )}
        </div>
      )}
      {!dirty && recovery?.completed && (
        <p className="structured-draft-note" role="status">
          The last draft was saved as an estimate.
          <Action
            to={
              '/estimates/structured/' +
              recovery.completed.id +
              '?version=' +
              recovery.completed.version
            }
          >
            View saved estimate
          </Action>
        </p>
      )}
      <nav
        className="structured-quick-nav estimate-view-navigation"
        aria-label="Estimate sections"
      >
        <a className="btn" href="#structured-client">
          Client
        </a>
        <a className="btn" href="#structured-coverage">
          Events
        </a>
        <a className="btn" href="#structured-outputs">
          Deliverables
        </a>
        <a className="btn" href="#structured-pricing">
          Pricing
        </a>
        <a className="btn" href="#structured-review">
          Review
        </a>
      </nav>
      <form
        aria-busy={busy}
        className="structured-layout structured-editor"
        onInvalidCapture={(event) => {
          let details = (event.target as HTMLElement).closest('details');
          while (details) {
            details.open = true;
            details = details.parentElement?.closest('details') ?? null;
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          void submit(true);
        }}
      >
        <fieldset disabled={busy} className="stack min-w-0">
          <div id="structured-client">
            <Section
              title="Client information"
              {...estimateSteps.client}
              expanded
            >
              {!saved && !lead && (
                <label>
                  Existing client
                  <ClientPicker
                    label="Existing client"
                    empty="New client"
                    value={useClient}
                    onChange={(found) => {
                      setUseClient(found?.id ?? '');
                      setClient({
                        name: found?.name ?? '',
                        phone: found?.phone ?? '',
                        couple: found?.couple ?? '',
                        address: found?.address ?? '',
                      });
                    }}
                  />
                </label>
              )}
              <div className="structured-grid">
                <Text
                  label="Estimate title"
                  value={estimate.title}
                  change={(title) => patch({ title })}
                  required
                />
                <Text
                  label="Client name"
                  value={client.name}
                  change={(name) => setClient({ ...client, name })}
                  required
                />
                <Text
                  label="Client phone"
                  value={client.phone}
                  change={(phone) => setClient({ ...client, phone })}
                />
                <Text
                  label="Couple or organization"
                  value={client.couple}
                  change={(couple) => setClient({ ...client, couple })}
                />
              </div>
              <Text
                label="Billing address"
                value={client.address}
                change={(address) => setClient({ ...client, address })}
              />
            </Section>
          </div>
          <Section title="Package selection" tone="amber" icon="package">
            <CatalogPicker
              label="Preview package defaults"
              catalog={catalog}
              kind="package"
              choose={setSelectedPackage}
            />
            {estimate.package && (
              <p>
                Package revision {estimate.package.revision} applied. Draft
                fields are editable.
              </p>
            )}
            {template && selectedPackage && (
              <div className="structured-row">
                <p>
                  <strong>{template.name}</strong> · Revision{' '}
                  {selectedPackage.revision}
                </p>
                <p>
                  Applying this package replaces the draft events, deliverables,
                  pricing, payment schedule and policy clauses.
                </p>
                <Outline scope={template.scope} />
                <DeliverableOutline scope={template.scope} />
                <CommercialSummary scope={template.scope} />
                <PolicyOutline scope={template.scope} />
                <div className="structured-actions">
                  <SmallButton
                    action={() => {
                      const next = copyScope(template.scope);
                      patch({
                        ...next,
                        lines: [
                          ...next.lines,
                          ...estimate.lines.filter(
                            (l) =>
                              l.state === 'optional' &&
                              !l.eventId &&
                              !l.requirementId &&
                              !template.scope.lines.some(
                                (t) =>
                                  t.master?.id === l.master?.id &&
                                  t.variantId === l.variantId,
                              ),
                          ),
                        ],
                        package: reference(selectedPackage),
                      });
                      setSelectedPackage(undefined);
                    }}
                  >
                    Apply package defaults
                  </SmallButton>
                  <SmallButton action={() => setSelectedPackage(undefined)}>
                    Keep current draft
                  </SmallButton>
                </div>
              </div>
            )}
          </Section>
          <DefaultsSummary initial={defaults} />
          <DraftScopeFields
            authoring
            scope={estimate}
            approvedPaymentTerms={defaults.approvedPaymentTerms}
            set={patch}
            catalog={catalog}
            owner={role === 'owner'}
          />
          {saved && (
            <Text
              label="What changed in this revision?"
              value={estimate.change}
              required
              multiline
              change={(change) => patch({ change })}
            />
          )}
        </fieldset>
        <aside className="structured-review" id="structured-review">
          <Panel title="Review estimate" {...estimateSteps.review}>
            <div className="stack">
              <DraftSummary
                scope={previewScope}
                totals={previewScope === estimate ? totals : undefined}
              />
              {!totals && (
                <p className="text-muted">
                  Calculate to review draft totals and validation.
                </p>
              )}
              {error && (
                <p className="text-danger" role="alert">
                  {error}
                </p>
              )}
            </div>
          </Panel>
        </aside>
        <div className="structured-actions structured-editor-footer">
          <Button
            type="button"
            className="btn"
            disabled={busy}
            onClick={(event) => {
              if (event.currentTarget.form?.reportValidity())
                void submit(false);
            }}
          >
            Calculate estimate
          </Button>
          <Button type="submit" className="btn primary" disabled={busy}>
            {busy
              ? 'Working…'
              : saved
                ? 'Save structured revision'
                : 'Save structured estimate'}
          </Button>
        </div>
      </form>
    </>
  );
}
