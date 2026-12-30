import { ContextIcon, PageTitle } from '../../../components/ui/ContextIcon';
import {
  estimateSteps as stepContext,
  productionContext,
} from '../../../app/layouts/studioContext';
import { studioRequest } from '../../../services/http/api';
import { useLayoutEffect } from 'react';
import { ClientPicker } from '../../sales/sales';
import { privateStorage } from '../../auth/privateSession';
import {
  discardConfirmation,
  useConfirmation,
} from '../../../app/providers/confirmation';
import { DefaultsSummary, useEstimateDefaults } from './EstimateStandard';
import { useAccountGuard } from '../../auth/account';
import { EventCrew } from '../../bookings/components/EventCrew';
import {
  crewTotal,
  customError,
  crewTextRows,
  maxPositions,
  serviceForRole,
} from '../../bookings/crew';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import { draftAmount, numericDraftError } from '../../../utils/numericInput';
import { normalizeDeliverableQuantities } from '../../packages/deliverables';
import { eventTimingError } from '../../../utils/timeInput';
import {
  Input,
  Button,
  Checkbox,
  Textarea,
} from '../../../components/ui/controls/Fields';
import {
  Combobox,
  Option,
  DatePicker,
  TimePicker,
} from '../../../components/ui/controls';
import {
  EstimateDeliverables,
  type DeliverableEdit,
} from './EstimateDeliverables';
import { EstimateRowActions } from './EstimateRowActions';
import {
  deliverableSummaries,
  initialDeliverables,
  hasQuantity,
} from '../../packages/deliverables';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Field, Panel } from '../../../components/ui/ui';
import { useStudio } from '../../../store/store';
import { type LegacyEstimateDraft } from '../../../store/workspaceContracts';
import {
  estimateNumber,
  uid,
  estimatePaymentTriggers,
  type EstimatePaymentTerm,
  type Client,
  type Lead,
  type Quote,
  type QuoteVersion,
  type Shoot,
} from '../../../types/model';
import { nextDay, scheduleLabel } from '../../calendar/eventSchedule';
import { money, toPaise } from '../../../utils/currency';
import { quoteTotal } from '../../finance/workspaceMoney';
import { today } from '../../../utils/dates';
import { type EventEdit } from '../pages/Estimates';
import { previewSchedule, EstimatePaymentTerms } from './EstimatePaymentTerms';
import { EstimatePriceSummary, EstimateReviewSection } from './EstimateReview';
import { DraftEstimatePreview } from './DraftEstimatePreview';

function blankEvent(clientId: string): Shoot {
  return {
    id: uid(),
    clientId,
    name: '',
    date: '',
    start: '',
    end: '',
    venue: '',
    coverage: ['Photography'],
    crew: [],
    crewRequirements: [],
  };
}

// Older drafts started with a placeholder event even if the user never added one.
function untouchedEvent(item: Shoot) {
  return !(
    item.name ||
    item.date ||
    item.endDate ||
    item.start ||
    item.end ||
    item.venue ||
    item.crew?.length ||
    item.crewRequirements?.length ||
    item.coverage.join() !== 'Photography'
  );
}

const estimateStepContexts = Object.values(stepContext);

const estimateSteps = [
  'Client Details',
  'Events & Coverage',
  'Deliverables',
  'Pricing & Payment Terms',
  'Review & Preview',
] as const;

type BuilderDraft = LegacyEstimateDraft & {
  eventEdit?: EventEdit;
  deliverableEdit?: DeliverableEdit;
  furthest?: number;
  step?: number;
  editingEvent?: string;
  openEndDate?: Record<string, boolean>;
};

function readBuilderDraft(key: string): BuilderDraft | undefined {
  try {
    const raw = privateStorage().getItem(key);
    if (raw) return JSON.parse(raw) as BuilderDraft;
  } catch {
    return undefined;
  }
}

export function EstimateForm({
  quote,
  client,
  clientId,
  lead,
  onSave,
}: {
  quote?: Quote;
  client?: Client;
  clientId?: string;
  lead?: Lead;
  onSave: (c: Client, v: QuoteVersion, selectedId?: string) => Promise<boolean>;
}) {
  const { data, saving, draftOwner, legacyEstimateDrafts } = useStudio();
  const { pathname, search } = useLocation();
  const draftKey = pathname + search;
  const [latest] = useState(() => quote?.versions.at(-1));
  const storageKey = draftOwner
    ? JSON.stringify([
        'studio-estimate-builder',
        draftOwner,
        draftKey,
        latest?.number,
      ])
    : undefined;
  const [restored] = useState<BuilderDraft | undefined>(
    () =>
      (storageKey && readBuilderDraft(storageKey)) ||
      legacyEstimateDrafts.get(draftKey),
  );
  const [draftPreview, setDraftPreview] = useState(false);
  const [editTerms, setEditTerms] = useState(false);
  const [step, setStep] = useState(restored?.step ?? 0);
  const [furthest, setFurthest] = useState(restored?.furthest ?? step);
  const [eventEdit, setEventEdit] = useState<EventEdit | undefined>(() => {
    if (restored?.eventEdit) return restored.eventEdit;
    const item = restored?.version.events.find(
      (entry) => entry.id === restored.editingEvent,
    );
    if (item)
      return {
        item,
        ...(untouchedEvent(item) && { insertAt: 0 }),
        multiDay: restored?.openEndDate?.[item.id] ?? !!item.endDate,
      };
  });
  const [deliverableEdit, setDeliverableEdit] = useState<
    DeliverableEdit | undefined
  >(restored?.deliverableEdit);
  const itemEditorOpen =
    (step === 1 && !!eventEdit) || (step === 2 && !!deliverableEdit);
  const [eventStatus, setEventStatus] = useState('');
  const confirm = useConfirmation();
  const [draftStatus, setDraftStatus] = useState(
    restored ? 'Draft recovered' : 'Drafts stay in this tab until sign-out.',
  );
  const [params] = useSearchParams();
  const requestedVersion = Number(params.get('reconcile'));
  const historical = quote?.versions.find(
    (version) => version.number === requestedVersion,
  );
  const prior = historical ?? latest;
  const defaults = useEstimateDefaults();
  const defaultTerms: EstimatePaymentTerm[] | undefined =
    defaults.data?.approvedPaymentTerms?.map((term) => ({
      ...term,
      mode: 'percentage',
    }));
  const issuedSource =
    historical &&
    data.documents.find(
      (doc) =>
        doc.kind === 'Estimate / Quotation' &&
        doc.estimateId === quote?.id &&
        doc.note.startsWith(`Version ${historical.number} · `),
    );
  const pack = data.settings.packages.find(
    (p) => p.id === params.get('package'),
  );
  // Older private drafts stored only the client object. Resolve its ID before
  // saving so recovery cannot accidentally create a second client.
  const [selectedClientId, selectClient] = useState(
    restored ? restored.selectedClientId : '',
  );
  const check = useRef<AbortController | null>(null);

  const [c, setClient] = useState<Client>(
    () =>
      restored?.client ??
      issuedSource?.client ??
      client ?? { id: uid(), name: '', phone: '', couple: '', address: '' },
  );
  useEffect(
    () => () => {
      check.current?.abort();
      check.current = null;
    },
    [step, c, selectedClientId],
  );
  const [v, setVersion] = useState<QuoteVersion>(
    () =>
      (restored && {
        ...restored.version,
        events: restored.version.events.filter((item) => !untouchedEvent(item)),
      }) ??
      (prior
        ? { ...structuredClone(prior), change: '' }
        : {
            number: 1,
            events: [],
            deliverables: [],
            price: pack?.price ?? 0,
            extras: 0,
            discount: 0,
            terms: lead?.request ?? '',
            change: '',
            date: today(),
          }),
  );
  const [pricing, setPricing] = useState(
    () =>
      restored?.pricing ?? {
        price: String(v.price),
        extras: String(
          (toPaise(v.extras) -
            (v.chargeableExtras ?? []).reduce(
              (sum, row) => sum + toPaise(row.value),
              0,
            )) /
            100,
        ),
        discount: String(v.discount),
      },
  );
  const effectivePaymentTerms =
    v.paymentTerms ?? (!quote ? defaultTerms : undefined);
  const pricedVersion = {
    ...v,
    paymentTerms: effectivePaymentTerms,
    price: draftAmount(pricing.price),
    extras:
      (toPaise(draftAmount(pricing.extras)) +
        (v.chargeableExtras ?? []).reduce(
          (sum, row) => sum + toPaise(row.value),
          0,
        )) /
      100,
    discount: draftAmount(pricing.discount),
  };
  const [selections, setSelections] = useState(
    () =>
      restored?.selections ??
      initialDeliverables(prior, pack?.deliverableSelections),
  );
  const [original] = useState(() => ({ c, v, pricing, selections }));
  const changed =
    !!restored ||
    original.c !== c ||
    original.v !== v ||
    original.pricing !== pricing ||
    original.selections !== selections ||
    !!eventEdit ||
    !!deliverableEdit;
  const writing = useRef(false);
  const draft = {
    client: c,
    selectedClientId,
    version: v,
    pricing,
    selections,
    step,
    furthest,
    eventEdit,
    deliverableEdit,
  };
  const serialized = JSON.stringify(draft);
  const persisted = useRef(
    restored && storageKey ? JSON.stringify(restored) : undefined,
  );
  function saveDraft(manual = false) {
    try {
      if (!storageKey) throw new Error('Draft storage unavailable');
      privateStorage().setItem(storageKey, serialized);
      persisted.current = serialized;
      if (manual) setDraftStatus('Draft saved for this tab until sign-out');
    } catch {
      legacyEstimateDrafts.set(draftKey, draft);
      setDraftStatus('Draft could only be kept in this session');
    }
  }
  useEffect(() => {
    if ((!changed && !persisted.current) || writing.current) return;
    try {
      if (!storageKey) throw new Error('Draft storage unavailable');
      privateStorage().setItem(storageKey, serialized);
      persisted.current = serialized;
    } catch {
      legacyEstimateDrafts.set(
        draftKey,
        JSON.parse(serialized) as BuilderDraft,
      );
    }
  }, [changed, draftKey, legacyEstimateDrafts, serialized, storageKey]);
  useAccountGuard(
    () => changed && persisted.current !== serialized && !writing.current,
  );
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (changed && persisted.current !== serialized) e.preventDefault();
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed, serialized]);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusTarget = useRef<string>('');
  useLayoutEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    focusTarget.current = '';
    if (target === 'heading') stepHeading.current?.focus();
    else if (target === 'event-editor')
      document.getElementById(eventEdit?.item.id + '-name')?.focus();
    else
      (
        document.getElementById(target) ??
        document.getElementById('builder-validation')
      )?.focus();
  });
  function goTo(next: number) {
    setErrors({});
    setStep(next);
    setFurthest((current) => Math.max(current, next));
    focusTarget.current = 'heading';
  }
  const [errors, setErrors] = useState<Record<string, string>>({});
  const summaryItems = deliverableSummaries(selections);
  const totalCrew = crewTotal(v.events);
  const [submitted, setSubmitted] = useState(false);
  const revision = (latest?.number ?? 0) + 1;
  function event(id: string, patch: Partial<Shoot>) {
    const fieldErrors = [
      ...('name' in patch ? [id + '-name'] : []),
      ...('coverage' in patch ? [id + '-coverage'] : []),
      ...('date' in patch ? [id + '-date'] : []),
      ...('date' in patch || 'endDate' in patch
        ? [id + '-end-date', id + '-end']
        : []),
      ...('start' in patch || 'end' in patch ? [id + '-end'] : []),
    ];
    if (fieldErrors.length)
      setErrors((current) => {
        if (!fieldErrors.some((key) => key in current)) return current;
        const next = { ...current };
        for (const key of fieldErrors) delete next[key];
        return next;
      });
    setEventEdit((current) =>
      current?.item.id === id
        ? { ...current, item: { ...current.item, ...patch } }
        : current,
    );
  }
  function openEvent(item: Shoot, insertAt?: number) {
    setErrors({});
    setEventStatus('');
    setEventEdit({ item, insertAt, multiDay: !!item.endDate });
    focusTarget.current = 'event-editor';
  }
  function addEvent() {
    const item = blankEvent(c.id);
    if (!v.events.length && lead) {
      item.name = lead.shoot?.category ?? '';
      item.date = lead.shoot?.date ?? '';
      item.venue = lead.shoot?.city ?? lead.city ?? '';
    }
    openEvent(item, v.events.length);
  }
  function eventDuplicate(item: Shoot) {
    return v.events.some(
      (other) =>
        other.id !== item.id &&
        other.name.trim().toLowerCase().replace(/\s+/g, ' ') ===
          item.name.trim().toLowerCase().replace(/\s+/g, ' ') &&
        other.date === item.date &&
        (other.endDate || other.date) === (item.endDate || item.date) &&
        (other.start || '') === (item.start || ''),
    );
  }
  function saveEvent(button: HTMLButtonElement) {
    if (!eventEdit) return;
    const { item, insertAt } = eventEdit;
    const edited = { ...item, name: item.name.trim(), clientId: c.id };
    const events = [...v.events];
    if (insertAt === undefined) {
      const index = events.findIndex((row) => row.id === item.id);
      if (index < 0) return;
      events[index] = edited;
    } else events.splice(insertAt, 0, edited);
    const invalid: Record<string, string> = {};
    validateEvents(invalid, [edited], events);
    if (eventEdit.multiDay && !item.endDate)
      invalid[item.id + '-end-date'] =
        'Choose an end date or turn off multi-day coverage.';
    if (eventDuplicate(edited))
      invalid[item.id + '-name'] =
        'This event already exists. Change its name, date or start time.';
    if (showErrors(invalid)) {
      setSubmitted(true);
      return;
    }
    const invalidInput = button
      .closest('fieldset')
      ?.querySelector<HTMLInputElement>('input:invalid');
    if (invalidInput && !invalidInput.reportValidity()) return;
    setVersion({ ...v, events });
    setEventEdit(undefined);
    setEventStatus(
      edited.name +
        (insertAt === undefined
          ? ' updated in the draft.'
          : ' added to the draft.'),
    );
    focusTarget.current = 'add-event';
  }
  function cancelEvent() {
    const originalEvent = v.events.find(
      (item) => item.id === eventEdit?.item.id,
    );
    const cancel = () => {
      setEventEdit(undefined);
      setErrors({});
      focusTarget.current = originalEvent
        ? 'event-summary-' + originalEvent.id
        : 'add-event';
    };
    if (
      originalEvent === eventEdit?.item ||
      (eventEdit && !eventEdit.multiDay && untouchedEvent(eventEdit.item))
    )
      cancel();
    else
      confirm({
        ...discardConfirmation,
        title: 'Discard changes to this event?',
        description:
          'The event list in your estimate draft will stay as it was.',
        onConfirm: cancel,
      });
  }
  function validateClient(invalid: Record<string, string>) {
    if (!c.name.trim()) invalid['client-name'] = 'Enter the client name.';
    if (c.name.trim().length > 300)
      invalid['client-name'] = 'Use 300 characters or fewer.';
  }
  function validateEvents(
    invalid: Record<string, string>,
    events = v.events,
    allEvents = events,
  ) {
    if (!events.length)
      invalid['add-event'] = 'Add at least one event to the estimate.';
    if (allEvents.length > 100)
      invalid['add-event'] = 'An estimate can have at most 100 events.';
    for (const item of events) {
      if (!item.name.trim())
        invalid[item.id + '-name'] = 'Enter the event name.';
      if (!nextDay(item.date))
        invalid[item.id + '-date'] = 'Choose an event date.';
      const timingError = eventTimingError(item);
      if (timingError === 'end-date')
        invalid[item.id + '-end-date'] =
          'Choose an end date on or after the event date.';
      if (timingError === 'end')
        invalid[item.id + '-end'] =
          'Choose a later end time or set a later end date.';
      const rows = item.crewRequirements ?? [];
      rows
        .filter((row) => row.code === 'custom')
        .forEach((row, i) => {
          const error = customError(rows, row);
          if (error) invalid[item.id + '-custom-' + i] = error;
        });
      if (!item.coverage.length)
        invalid[item.id + '-coverage'] =
          'Choose at least one type of coverage.';
    }
    if (crewTotal(allEvents) > maxPositions)
      invalid['crew-limit'] = 'Too many crew positions.';
  }
  function validateDeliverables(invalid: Record<string, string>) {
    const names = new Set<string>();
    const selectedKinds = new Set(
      selections
        .filter((item) => item.kind !== 'Custom')
        .map((item) => item.kind),
    );
    for (const [index, item] of selections.entries()) {
      if (item.kind !== 'Custom') {
        const error =
          hasQuantity(item.kind) &&
          numericDraftError(item.quantity || '1', { min: 1 });
        if (error) invalid['deliverable-' + index] = error;
        continue;
      }
      const name = item.name
        ?.trim()
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .replace(/^row data$/, 'raw data');
      if (
        !name ||
        names.has(name) ||
        (name === 'raw data' && selectedKinds.has('Raw Data'))
      )
        invalid['deliverable-' + index] = name
          ? 'Remove duplicate custom deliverables.'
          : 'Name each custom deliverable.';
      if (name) names.add(name);
    }
  }
  function validatePricing(invalid: Record<string, string>) {
    for (const [key, value] of Object.entries(pricing)) {
      const error = numericDraftError(value, { decimals: 2, max: 100_000_000 });
      if (error) invalid['price-' + key] = error;
    }
    if (!pricing.price.trim())
      invalid['price-price'] = 'Enter the package price.';
    if (quoteTotal(pricedVersion) < 0)
      invalid['price-discount'] =
        'Discount cannot exceed the price and extras.';
    const terms = effectivePaymentTerms ?? [];
    if (
      terms.some(
        (term) =>
          !term.name.trim() ||
          !term.paymentTrigger ||
          (term.mode !== 'remaining' && term.value <= 0),
      )
    ) {
      invalid['payment-error'] =
        'Give each milestone a name, a trigger and a positive amount.';
    } else if (
      terms.length &&
      terms.every((term) => term.mode === 'percentage') &&
      terms.reduce((sum, term) => sum + term.value, 0) !== 10000
    ) {
      invalid['payment-error'] = 'Payment milestones must total 100%.';
    }
    const schedule = previewSchedule(pricedVersion) ?? [];
    if (
      !invalid['payment-error'] &&
      terms.length &&
      (terms.filter((term) => term.mode === 'remaining').length > 1 ||
        schedule.some((term) => term.amount < 0) ||
        schedule.reduce((sum, term) => sum + toPaise(term.amount), 0) !==
          toPaise(quoteTotal(pricedVersion)))
    )
      invalid['payment-error'] =
        'Payment milestones must reconcile to the total payable.';
    if (prior && !v.change.trim())
      invalid['revision-change'] = 'Explain what changed in this revision.';
  }
  function showErrors(invalid: Record<string, string>) {
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    const item = v.events.find((entry) => first?.startsWith(entry.id + '-'));
    if (item && !eventEdit) setEventEdit({ item, multiDay: !!item.endDate });
    if (first) focusTarget.current = first;
    return !!first;
  }
  function validateStepRange(first: number, last: number) {
    const checks = [
      validateClient,
      validateEvents,
      validateDeliverables,
      validatePricing,
    ];
    for (let index = first; index <= last; index++) {
      const invalid: Record<string, string> = {};
      checks[index](invalid);
      if (Object.keys(invalid).length) {
        setSubmitted(true);
        goTo(index);
        showErrors(invalid);
        return false;
      }
    }
    return true;
  }
  function finishOpenEditors() {
    if ((step === 1 || step === 4) && eventEdit) {
      goTo(1);
      showErrors({
        'event-editor-actions':
          'Save or cancel the open event before continuing.',
      });
      return false;
    }
    if ((step === 2 || step === 4) && deliverableEdit) {
      goTo(2);
      showErrors({
        'deliverable-editor-actions':
          'Save or cancel the open deliverable before continuing.',
      });
      return false;
    }
    return true;
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || writing.current) return;
    if (latest?.number !== quote?.versions.at(-1)?.number) {
      setErrors({
        revision:
          'A newer revision was saved. Open the latest revision before saving again.',
      });
      return;
    }
    if (
      !finishOpenEditors() ||
      !validateStepRange(step === 4 ? 0 : step, Math.min(3, step))
    )
      return;
    if (!e.currentTarget.reportValidity()) return;
    let selected = selectedClientId;
    if (
      !clientId &&
      !selected &&
      (selected === undefined || (step === 0 && c.phone.trim()))
    ) {
      if (check.current) return;
      const controller = new AbortController();
      check.current = controller;
      try {
        const result = await studioRequest<{
          selected?: string;
          duplicate: boolean;
        }>(
          'clients/options',
          {
            phone: c.phone,
            draftId: selected === undefined ? c.id : undefined,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (result.duplicate) {
          goTo(0);
          showErrors({
            'client-phone':
              'This mobile number belongs to an existing client. Select that client.',
          });
          return;
        }
        selected = result.selected ?? '';
        selectClient(selected);
      } catch {
        if (!controller.signal.aborted)
          showErrors({
            'client-phone': 'Could not check this client. Please retry.',
          });
        return;
      } finally {
        if (check.current === controller) check.current = null;
      }
    }
    setErrors({});
    if (step < 4) {
      goTo(step + 1);
      return;
    }
    const deliverableSelections = normalizeDeliverableQuantities(
      selections,
    ).filter((item) => item.kind !== 'Custom' || item.name?.trim());
    writing.current = true;
    try {
      if (
        await onSave(
          c,
          {
            ...pricedVersion,
            events: v.events.map((item) => ({
              ...item,
              crewRequirements: item.crewRequirements ?? [],
            })),
            number: revision,
            date: today(),
            deliverables: deliverableSummaries(deliverableSelections),
            deliverableSelections,
          },
          selected || undefined,
        )
      ) {
        legacyEstimateDrafts.delete(draftKey);
        try {
          if (storageKey) privateStorage().removeItem(storageKey);
        } catch {
          /* Browser storage may be unavailable. */
        }
      }
    } finally {
      writing.current = false;
    }
  }
  return (
    <div className="estimate-editor">
      <header className="estimate-page-title">
        <Link
          to={quote ? '/estimates/' + quote.id : '/estimates'}
          className="estimate-back"
        >
          <span aria-hidden="true">←</span>{' '}
          {quote ? 'Back to estimate' : 'Back to Estimates'}
        </Link>
        <div>
          <PageTitle icon="estimate">
            {quote ? 'Edit Estimate' : 'Create Estimate'}
          </PageTitle>
          {quote ? (
            <p>
              {estimateNumber(data, quote)} · Revision {revision}
            </p>
          ) : (
            pack && (
              <p>
                Based on {pack.name}. Inherited deliverables and pricing can be
                adjusted.
              </p>
            )
          )}
        </div>
      </header>
      <p className="estimate-progress-label">
        Step {step + 1} of {estimateSteps.length}
      </p>
      <nav className="builder-steps" aria-label="Estimate steps">
        {estimateSteps.map((label, index) => (
          <Button
            key={label}
            data-tone={estimateStepContexts[index].tone}
            type="button"
            aria-current={index === step ? 'step' : undefined}
            disabled={index > furthest}
            onClick={() => goTo(index)}
          >
            <span
              aria-hidden="true"
              className={
                'estimate-step-number' +
                (index < furthest && index !== step ? ' is-complete' : '')
              }
            >
              {index < furthest && index !== step ? '✓' : index + 1}
            </span>
            <ContextIcon icon={estimateStepContexts[index].icon} />
            {label}
            {index < furthest && index !== step && (
              <small className="sr-only"> (previously completed)</small>
            )}
          </Button>
        ))}
      </nav>
      <h2 ref={stepHeading} tabIndex={-1} className="sr-only">
        {estimateSteps[step]}
      </h2>
      <form
        noValidate
        className="estimate-form builder-form"
        onSubmit={(e) => void submit(e)}
      >
        <div className="estimate-fields">
          {step === 0 && (
            <Panel
              id="estimate-client"
              title="Client Details"
              {...stepContext.client}
            >
              {!clientId && (
                <Field label="Client record">
                  <ClientPicker
                    label="Client record"
                    empty="Create new client"
                    value={selectedClientId ?? ''}
                    onChange={(item) => {
                      selectClient(item?.id ?? '');
                      setClient(
                        item ?? {
                          id: uid(),
                          name: '',
                          phone: '',
                          couple: '',
                          address: '',
                        },
                      );
                      setErrors({});
                    }}
                  />
                </Field>
              )}
              <div className="estimate-client-grid grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ['name', 'Client name'],
                    ['phone', 'Mobile number (optional)'],
                    ['couple', 'Bride & Groom names (optional)'],
                    ['address', 'Address (optional)'],
                  ] as const
                ).map(([key, label]) => (
                  <Field
                    key={key}
                    label={label}
                    error={errors['client-' + key]}
                  >
                    <Input
                      value={c[key]}
                      id={'client-' + key}
                      maxLength={key === 'address' ? 5000 : 300}
                      onChange={(e) =>
                        setClient({ ...c, [key]: e.target.value })
                      }
                    />
                  </Field>
                ))}
              </div>
            </Panel>
          )}
          {step === 1 && (
            <Panel
              id="estimate-events"
              title="Events & Coverage"
              {...stepContext.events}
              action={
                !eventEdit &&
                v.events.length > 0 && (
                  <Button
                    type="button"
                    id="add-event"
                    disabled={v.events.length >= 100}
                    onClick={addEvent}
                  >
                    Add Another Event
                  </Button>
                )
              }
            >
              <p className="estimate-save-status" role="status">
                {eventStatus}
              </p>
              {!eventEdit && !v.events.length && (
                <div className="estimate-empty">
                  <h3>No events added</h3>
                  <p>Add a shoot or function to plan its coverage and crew.</p>
                  {errors['add-event'] && (
                    <p className="text-danger">{errors['add-event']}</p>
                  )}
                  <Button
                    className="btn primary"
                    id="add-event"
                    type="button"
                    onClick={addEvent}
                  >
                    Add Event
                  </Button>
                </div>
              )}
              {!eventEdit &&
                v.events.some(
                  (item, index) =>
                    !!item.date &&
                    v.events
                      .slice(0, index)
                      .some((earlier) => earlier.date > item.date),
                ) && (
                  <p className="text-sm text-accent" role="status">
                    Some events are out of date order. Verify their dates or
                    reorder the events.
                  </p>
                )}
              {(eventEdit ? [eventEdit.item] : v.events).map((item, index) => {
                if (!eventEdit) {
                  const label = item.name || 'Incomplete event';
                  return (
                    <article
                      className="estimate-event builder-event-card"
                      key={item.id}
                      id={'event-summary-' + item.id}
                      tabIndex={-1}
                    >
                      <div className="min-w-0">
                        <strong>{label}</strong>
                        <p className="text-sm text-muted">
                          {item.date ? scheduleLabel(item) : 'Date required'} ·{' '}
                          {item.coverage.join(', ')}
                        </p>
                        <p className="text-xs text-muted">
                          {item.venue || 'Venue to be confirmed'} ·{' '}
                          {crewTotal([item])} crew positions
                        </p>
                      </div>
                      <EstimateRowActions
                        label={label}
                        onEdit={() => openEvent(item)}
                        onDuplicate={() =>
                          openEvent(
                            { ...structuredClone(item), id: uid() },
                            index + 1,
                          )
                        }
                        canDuplicate={v.events.length < 100}
                        onMove={(offset) => {
                          const events = [...v.events];
                          const [moved] = events.splice(index, 1);
                          events.splice(index + offset, 0, moved);
                          setVersion({ ...v, events });
                          focusTarget.current = 'event-summary-' + item.id;
                        }}
                        onRemove={() =>
                          confirm({
                            ...discardConfirmation,
                            title: 'Remove ' + label + '?',
                            description:
                              'This removes the event and its crew requirements from this estimate draft.',
                            confirmLabel: 'Remove event',
                            onConfirm: () => {
                              setVersion((current) => ({
                                ...current,
                                events: current.events.filter(
                                  (entry) => entry.id !== item.id,
                                ),
                              }));
                              setEventStatus(
                                label + ' removed from the draft.',
                              );
                              focusTarget.current = 'add-event';
                            },
                          })
                        }
                        first={index === 0}
                        last={index === v.events.length - 1}
                      />
                    </article>
                  );
                }

                const multiDay = eventEdit.multiDay;
                const position =
                  eventEdit.insertAt ??
                  v.events.findIndex((row) => row.id === item.id);
                return (
                  <fieldset className="estimate-event" key={item.id}>
                    <legend className="sr-only">
                      {eventEdit.insertAt === undefined
                        ? 'Edit event'
                        : 'Add event'}
                    </legend>
                    <div>
                      <h3 className="font-semibold">
                        {eventEdit.insertAt === undefined
                          ? 'Edit event'
                          : 'New event'}
                      </h3>
                      <p className="text-sm text-muted">
                        Save the event to add its details to this estimate
                        draft.
                      </p>
                    </div>
                    <Field label="Event name" error={errors[item.id + '-name']}>
                      <Input
                        id={item.id + '-name'}
                        value={item.name}
                        maxLength={300}
                        placeholder="e.g. Wedding ceremony"
                        onChange={(e) =>
                          event(item.id, { name: e.target.value })
                        }
                      />
                    </Field>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label="Event date"
                        error={errors[item.id + '-date']}
                      >
                        <DatePicker
                          aria-label="Date"
                          id={item.id + '-date'}
                          value={item.date}
                          onValueChange={(date) => event(item.id, { date })}
                        />
                      </Field>
                      {multiDay && (
                        <Field
                          label="End date"
                          error={errors[item.id + '-end-date']}
                        >
                          <DatePicker
                            aria-label="End date"
                            id={item.id + '-end-date'}
                            value={item.endDate ?? ''}
                            onValueChange={(value) =>
                              event(item.id, { endDate: value || undefined })
                            }
                          />
                        </Field>
                      )}
                    </div>
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={multiDay}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setEventEdit(
                            (current) =>
                              current && { ...current, multiDay: checked },
                          );
                          if (!checked) event(item.id, { endDate: undefined });
                        }}
                      />
                      Multi-day event
                    </label>
                    {item.date && item.date < today() && (
                      <p className="text-sm text-accent" role="status">
                        This start date is in the past. Verify that it is
                        intentional.
                      </p>
                    )}
                    <div className="estimate-event-times">
                      <Field label="Start time (optional)">
                        <TimePicker
                          value={item.start}
                          onValueChange={(selectedValue) =>
                            event(item.id, { start: selectedValue })
                          }
                        />
                      </Field>
                      <Field
                        label="End time (optional)"
                        error={errors[item.id + '-end']}
                      >
                        <TimePicker
                          id={item.id + '-end'}
                          value={item.end}
                          onValueChange={(selectedValue) =>
                            event(item.id, { end: selectedValue })
                          }
                        />
                      </Field>
                    </div>
                    <div className="event-location">
                      <Field label="Venue (optional)">
                        <Input
                          placeholder="Venue or TBC"
                          value={item.venue}
                          onChange={(e) =>
                            event(item.id, { venue: e.target.value })
                          }
                        />
                      </Field>

                      <div
                        className="event-services"
                        role="group"
                        aria-label="Services"
                      >
                        <span className="text-xs font-medium text-muted">
                          Services
                        </span>
                        <div className="flex min-h-[var(--control-height)] flex-wrap items-center gap-x-4 gap-y-1">
                          {['Photography', 'Video', 'Drone'].map(
                            (check, coverageIndex) => (
                              <label
                                key={check}
                                className="coverage-option flex items-center gap-1.5"
                                data-tone={productionContext(check).tone}
                              >
                                <Checkbox
                                  id={
                                    coverageIndex === 0
                                      ? item.id + '-coverage'
                                      : undefined
                                  }
                                  aria-describedby={
                                    errors[item.id + '-coverage']
                                      ? item.id + '-coverage-error'
                                      : undefined
                                  }
                                  checked={item.coverage.includes(check)}
                                  onChange={(e) =>
                                    event(item.id, {
                                      coverage: e.target.checked
                                        ? [...item.coverage, check]
                                        : item.coverage.filter(
                                            (s) => s !== check,
                                          ),
                                    })
                                  }
                                />
                                <ContextIcon
                                  icon={productionContext(check).icon}
                                />
                                {check}
                              </label>
                            ),
                          )}
                          {errors[item.id + '-coverage'] && (
                            <p
                              id={item.id + '-coverage-error'}
                              className="text-danger"
                              role="alert"
                            >
                              {errors[item.id + '-coverage']}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <EventCrew
                      compact
                      event={item}
                      index={position}
                      submitted={submitted}
                      onChange={(crewRequirements) => {
                        const coverage = new Set(item.coverage);
                        for (const row of crewRequirements) {
                          const service = serviceForRole[row.code];
                          if (
                            service &&
                            !item.crewRequirements?.some(
                              (prev) => prev.code === row.code,
                            )
                          )
                            coverage.add(service);
                        }
                        event(item.id, {
                          crewRequirements,
                          coverage: [...coverage],
                        });
                      }}
                    />
                    <div
                      className="actions estimate-inline-actions"
                      id="event-editor-actions"
                      tabIndex={-1}
                    >
                      <Button type="button" onClick={cancelEvent}>
                        Cancel event
                      </Button>
                      <Button
                        type="button"
                        className="btn primary"
                        onClick={(e) => saveEvent(e.currentTarget)}
                      >
                        {eventEdit.insertAt === undefined
                          ? 'Save Changes'
                          : 'Save Event'}
                      </Button>
                    </div>
                  </fieldset>
                );
              })}
              {totalCrew > maxPositions && (
                <p
                  tabIndex={-1}
                  id="crew-limit"
                  role="alert"
                  className="text-danger"
                >
                  {totalCrew} positions selected. Reduce the estimate to{' '}
                  {maxPositions} or fewer.
                </p>
              )}
            </Panel>
          )}
          {step === 2 && (
            <Panel
              id="estimate-deliverables"
              title="Deliverables"
              {...stepContext.deliverables}
            >
              <EstimateDeliverables
                value={selections}
                onChange={setSelections}
                draft={deliverableEdit}
                onDraft={setDeliverableEdit}
                errors={errors}
              />
            </Panel>
          )}
          {step === 3 && (
            <Panel
              id="estimate-pricing"
              title="Pricing & Payment Terms"
              {...stepContext.pricing}
            >
              <DefaultsSummary
                status={defaults}
                onConfigure={() => legacyEstimateDrafts.set(draftKey, draft)}
              />
              <div className="estimate-pricing-grid grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ['price', 'Package price'],
                    ['extras', 'Additional services (manual)'],
                    ['discount', 'Discount'],
                  ] as const
                ).map(([key, label]) => (
                  <Field
                    key={key}
                    label={label + ' (₹)'}
                    error={errors['price-' + key]}
                  >
                    <NumberInput
                      required={key === 'price'}
                      id={'price-' + key}
                      decimals={2}
                      value={pricing[key]}
                      onChange={(e) => {
                        const value = e.target.value;
                        setPricing((current) => ({ ...current, [key]: value }));
                        setErrors((current) => {
                          if (!('price-discount' in current)) return current;
                          const next = { ...current };
                          delete next['price-discount'];
                          return next;
                        });
                      }}
                    />
                  </Field>
                ))}
              </div>
              {!!defaults.data?.standard.rates.some((rate) => rate.price) && (
                <Field label="Add a chargeable service">
                  <Combobox
                    aria-label="Add a chargeable service"
                    value=""
                    onValueChange={(value) => {
                      const rate = defaults.data?.standard.rates[Number(value)];
                      if (!value || !rate?.price) return;
                      setVersion((current) => ({
                        ...current,
                        chargeableExtras: [
                          ...(current.chargeableExtras ?? []),
                          { label: rate.name, value: rate.price! / 100 },
                        ],
                      }));
                    }}
                  >
                    <Option value="">Choose from the rate card</Option>
                    {defaults.data.standard.rates.map((rate, index) =>
                      rate.price &&
                      !(v.chargeableExtras ?? []).some(
                        (item) => item.label === rate.name,
                      ) ? (
                        <Option key={index} value={String(index)}>
                          {rate.name + ' · ' + money(rate.price / 100)}
                        </Option>
                      ) : null,
                    )}
                  </Combobox>
                </Field>
              )}
              {v.chargeableExtras?.map((row, index) => (
                <div
                  key={row.label}
                  className="builder-event-card rounded-md border border-line p-2 text-sm"
                >
                  <span>
                    {row.label} · {money(row.value)}
                  </span>
                  <Button
                    type="button"
                    aria-label={'Remove ' + row.label}
                    onClick={() =>
                      setVersion((current) => ({
                        ...current,
                        chargeableExtras: current.chargeableExtras?.filter(
                          (_, i) => i !== index,
                        ),
                      }))
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <EstimatePriceSummary version={pricedVersion} />
              {historical && (
                <div className="mt-4 space-y-2 rounded-md border border-line p-3 text-sm">
                  <p>
                    Review the agreed payment terms for issued revision V
                    {historical.number} using the original document and client
                    correspondence. Issue the reconciled revision and obtain
                    client acceptance.
                  </p>
                  {issuedSource && (
                    <Link
                      className="underline"
                      to={'/documents/' + issuedSource.id}
                      target="_blank"
                      rel="noopener"
                    >
                      View original issued estimate
                    </Link>
                  )}
                </div>
              )}
              <section className="grid gap-2 border-t border-line pt-3">
                <div className="builder-event-card">
                  <h3 className="font-semibold">Payment schedule</h3>
                  <Button
                    type="button"
                    aria-expanded={editTerms}
                    onClick={() => setEditTerms(!editTerms)}
                  >
                    {editTerms ? 'Hide payment editor' : 'Customize schedule'}
                  </Button>
                </div>
                {!editTerms &&
                  (effectivePaymentTerms?.length ? (
                    <ul className="grid gap-1.5 text-sm">
                      {previewSchedule(pricedVersion)?.map((term) => (
                        <li
                          key={term.id}
                          className="builder-event-card border-b border-line py-1"
                        >
                          <span>
                            {term.label}
                            {term.percentage === undefined
                              ? ''
                              : ' · ' + term.percentage + '%'}
                            <small className="block text-muted">
                              {term.paymentTrigger &&
                                estimatePaymentTriggers[term.paymentTrigger]}
                            </small>
                          </span>
                          <strong className="tabular-nums">
                            {money(term.amount)}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted">
                      Add an agreed payment schedule before issuing.
                    </p>
                  ))}
              </section>
              {editTerms && (
                <EstimatePaymentTerms
                  terms={effectivePaymentTerms ?? []}
                  inherited={
                    !quote && !v.paymentTerms && !!defaultTerms?.length
                  }
                  defaults={defaultTerms}
                  onChange={(paymentTerms) =>
                    setVersion((current) => ({ ...current, paymentTerms }))
                  }
                />
              )}
              {errors['payment-error'] && (
                <p
                  className="text-sm text-danger"
                  id="payment-error"
                  role="alert"
                  tabIndex={-1}
                >
                  {errors['payment-error']}
                </p>
              )}
              <Field label="Notes & Studio Terms (optional)">
                <Textarea
                  value={v.terms}
                  maxLength={5000}
                  onChange={(e) => setVersion({ ...v, terms: e.target.value })}
                />
              </Field>
              {prior && (
                <Field
                  label="What changed in this revision?"
                  error={errors['revision-change']}
                >
                  <Input
                    id="revision-change"
                    value={v.change}
                    maxLength={5000}
                    onChange={(e) =>
                      setVersion({ ...v, change: e.target.value })
                    }
                  />
                </Field>
              )}
            </Panel>
          )}
          {step === 4 && (
            <Panel
              id="estimate-review"
              title="Review & Preview"
              {...stepContext.review}
            >
              <div className="estimate-review-sections">
                <EstimateReviewSection
                  title="Client details"
                  onEdit={() => goTo(0)}
                >
                  <strong>{c.name}</strong>
                  {[c.couple, c.phone, c.address]
                    .filter(Boolean)
                    .map((detail, i) => (
                      <p key={i}>{detail}</p>
                    ))}
                </EstimateReviewSection>
                <EstimateReviewSection
                  title="Events & crew"
                  onEdit={() => goTo(1)}
                >
                  <ul className="estimate-review-events">
                    {v.events.map((item) => (
                      <li key={item.id}>
                        <strong>{item.name}</strong>
                        <p>
                          {scheduleLabel(item)} ·{' '}
                          {item.venue || 'Venue to be confirmed'}
                        </p>
                        <p>{item.coverage.join(', ')}</p>
                        {!!crewTotal([item]) && (
                          <p>
                            {crewTextRows(item.crewRequirements).join(' · ')}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </EstimateReviewSection>
                <EstimateReviewSection
                  title="Deliverables"
                  onEdit={() => goTo(2)}
                >
                  {summaryItems.length ? (
                    <ul className="list-disc ps-4">
                      {summaryItems.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No deliverables included.</p>
                  )}
                </EstimateReviewSection>
                <EstimateReviewSection
                  title="Pricing & payment terms"
                  onEdit={() => goTo(3)}
                >
                  <EstimatePriceSummary version={pricedVersion} />
                  {!!effectivePaymentTerms?.length && (
                    <ul className="estimate-review-events">
                      {previewSchedule(pricedVersion)?.map((term) => (
                        <li key={term.id} className="builder-event-card">
                          <span>
                            {term.label}
                            {term.percentage === undefined
                              ? ''
                              : ' · ' + term.percentage + '%'}
                          </span>
                          <strong>{money(term.amount)}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                  {v.terms && <p className="whitespace-pre-wrap">{v.terms}</p>}
                  {prior && <p>Revision note: {v.change}</p>}
                </EstimateReviewSection>
              </div>
              <div className="actions mt-4">
                <Button
                  type="button"
                  onClick={() => {
                    if (finishOpenEditors() && validateStepRange(0, 3))
                      setDraftPreview(true);
                  }}
                >
                  Preview Estimate
                </Button>
                {quote && (
                  <Link className="btn" to={'/estimates/' + quote.id}>
                    Version History
                  </Link>
                )}
              </div>
            </Panel>
          )}
          {Object.keys(errors).length > 0 && (
            <p
              id="builder-validation"
              role="alert"
              tabIndex={-1}
              className="text-sm text-danger"
            >
              {Object.values(errors)[0]}
            </p>
          )}
        </div>
        <div className="builder-footer print-hidden">
          <div>
            <p className="text-xs text-muted">Total payable</p>
            <strong className="tabular-nums">
              {money(quoteTotal(pricedVersion))}
            </strong>
            <p className="text-xs text-muted" role="status">
              {itemEditorOpen
                ? 'Finish the open item before moving to the next step.'
                : draftStatus}
            </p>
          </div>
          <div className="actions">
            <Button
              type="button"
              disabled={step === 0 || saving}
              onClick={() => {
                setErrors({});
                goTo(step - 1);
              }}
            >
              Back
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => saveDraft(true)}
            >
              Save Draft
            </Button>
            <Button
              className="btn primary"
              disabled={saving || itemEditorOpen}
              title={
                itemEditorOpen
                  ? 'Save or cancel the open item first'
                  : undefined
              }
            >
              {saving
                ? 'Saving…'
                : step < 4
                  ? [
                      'Add Events & Coverage',
                      'Choose Deliverables',
                      'Set Pricing & Terms',
                      'Review Estimate',
                    ][step]
                  : prior
                    ? 'Save Revision'
                    : 'Create Estimate'}
            </Button>
          </div>
        </div>
      </form>
      {draftPreview && (
        <DraftEstimatePreview
          client={c}
          version={{ ...pricedVersion, deliverables: summaryItems }}
          standard={defaults.data?.standard}
          close={() => setDraftPreview(false)}
        />
      )}
    </div>
  );
}

export { DraftEstimatePreview } from './DraftEstimatePreview';
