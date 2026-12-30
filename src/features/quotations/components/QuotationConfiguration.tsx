import { useEffect, useState } from 'react';
import { topics } from '../../estimates/structuredEstimate';
import { Button, Checkbox } from '../../../components/ui/controls/Fields';
import { Panel } from '../../../components/ui/ui';
import {
  Num,
  Section,
  Text,
} from '../../estimates/components/StructuredFields';
import { type Configuration, api, message } from '../quotationModels';
import { HistoricalReview } from '../pages/HistoricalReview';

export function Toggle({
  label,
  value,
  change,
}: {
  label: string;
  value: boolean;
  change: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2">
      <Checkbox
        checked={value}
        onChange={(event) => change(event.target.checked)}
      />{' '}
      {label}
    </label>
  );
}

export function QuotationConfiguration({
  onApproved,
  taxFirst = false,
  onDirtyChange,
  onBusyChange,
}: {
  onApproved?: () => void;
  taxFirst?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
} = {}) {
  const [config, setConfig] = useState<{
    revision: number;
    value: Configuration;
    pending?: string[];
  }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [attempt, retry] = useState(0);
  const [reviewed, setReviewed] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void api<{ revision: number; value: Configuration; pending?: string[] }>(
      'settings',
      undefined,
      abort.signal,
    )
      .then((result) => {
        if (!abort.signal.aborted) setConfig(result);
      })
      .catch((cause) => {
        if (!abort.signal.aborted) setError(message(cause));
      });
    return () => abort.abort();
  }, [attempt]);
  if (!config)
    return (
      <div className="stack">
        <p role={error ? 'alert' : 'status'}>
          {error || 'Loading quotation settings…'}
        </p>
        {error && (
          <Button
            type="button"
            onClick={() => {
              setError('');
              retry((n) => n + 1);
            }}
          >
            Retry
          </Button>
        )}
      </div>
    );
  const { revision, value } = config;
  function set(patch: Partial<Configuration>) {
    setConfig(
      (current) =>
        current && {
          ...current,
          value: { ...current.value, approved: false, ...patch },
        },
    );
    setSaved(false);
    setReviewed(false);
    onDirtyChange?.(true);
  }
  async function submit(approve = value.approved) {
    if (busy) return;
    setBusy(true);
    onBusyChange?.(true);
    setError('');
    try {
      setConfig(
        await api('settings', {
          revision,
          value: { ...value, approved: approve },
        }),
      );
      setSaved(true);
      onDirtyChange?.(false);
      if (approve) onApproved?.();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  if (onApproved) {
    const contactFields = (
      <section className="stack" aria-label="Business and contact details">
        <h3 className="font-semibold">Business &amp; contact details</h3>
        <div className="structured-grid">
          <Text
            label="Studio name"
            required
            value={value.studioName}
            change={(studioName) => set({ studioName })}
          />
          <Text
            label="Legal business name"
            value={value.legalName ?? ''}
            change={(legalName) => set({ legalName })}
          />
          <Text
            label="Studio phone"
            value={value.phone}
            change={(phone) => set({ phone })}
          />
          <Text
            label="Studio email"
            value={value.email}
            change={(email) => set({ email })}
          />
          <Text
            label="Studio WhatsApp number"
            value={value.whatsapp}
            change={(whatsapp) => set({ whatsapp })}
          />
          <Text
            label="Official website"
            value={value.website}
            change={(website) => set({ website })}
          />
        </div>
        {!(
          value.phone.trim() ||
          value.email.trim() ||
          value.whatsapp.trim()
        ) && (
          <p className="text-sm text-muted">
            Add at least one verified contact clients can use.
          </p>
        )}
      </section>
    );
    const taxFields = (
      <section className="stack" aria-label="Tax policy">
        <h3 className="font-semibold">Tax policy</h3>
        <Text
          label="Tax wording for clients"
          value={value.taxStatement ?? ''}
          multiline
          change={(taxStatement) => set({ taxStatement, taxApproval: '' })}
        />
        <Text
          label="Accountant approval reference (private)"
          value={value.taxApproval ?? ''}
          change={(taxApproval) => set({ taxApproval })}
        />
        <p className="text-sm text-muted">
          Use the exact wording your accountant approved. This wording does not
          calculate tax or change prices.
        </p>
      </section>
    );
    return (
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (reviewed) void submit(true);
        }}
      >
        <fieldset className="stack" disabled={busy}>
          {taxFirst ? (
            <>
              {taxFields}
              {contactFields}
            </>
          ) : (
            <>
              {contactFields}
              {taxFields}
            </>
          )}
          <label className="package-check">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(event) => setReviewed(event.target.checked)}
            />
            I verified these business and contact details and any tax wording
            entered.
          </label>
          <div>
            <Button
              className="btn primary"
              disabled={
                !reviewed ||
                !(
                  value.phone.trim() ||
                  value.email.trim() ||
                  value.whatsapp.trim()
                ) ||
                Boolean(value.taxStatement?.trim()) !==
                  Boolean(value.taxApproval?.trim()) ||
                (taxFirst && !value.taxStatement?.trim())
              }
            >
              {busy ? 'Saving…' : 'Save & Approve'}
            </Button>
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </form>
    );
  }
  return (
    <Panel title="Quotation policy and access">
      <p className="text-muted">
        Editing settings clears the local approval checkbox. Use signed
        references to track owner and accountant decisions.
      </p>
      {!!config.pending?.length && (
        <details className="structured-row">
          <summary>
            Pending approval items in saved revision {config.revision}
          </summary>
          <ul className="structured-list">
            {config.pending.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      )}
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset className="stack" disabled={busy}>
          <div className="structured-grid">
            <Text
              label="Display studio name"
              value={value.studioName}
              change={(studioName) => set({ studioName })}
              required
            />
            <Text
              label="Legal studio identity for future quotations"
              value={value.legalName || ''}
              change={(legalName) => set({ legalName })}
            />
            <Text
              label="Private accountant approval reference"
              value={value.taxApproval || ''}
              change={(taxApproval) => set({ taxApproval })}
            />
            <Text
              label="Studio timezone"
              value={value.timezone}
              change={(timezone) => set({ timezone })}
              required
            />
            <Num
              label="Approved validity days"
              value={value.validityDays ?? undefined}
              change={(days) => set({ validityDays: days ?? null })}
              min={1}
              max={90}
              optional
            />
            <Text
              label="Approved client-facing tax statement (no automatic tax calculation)"
              value={value.taxStatement || ''}
              change={(taxStatement) => set({ taxStatement, taxApproval: '' })}
            />
            <Text
              label="Private policy approval reference"
              value={value.policyApproval || ''}
              change={(policyApproval) => set({ policyApproval })}
            />
            <Text
              label="Studio phone"
              value={value.phone}
              change={(phone) => set({ phone })}
            />
            <Text
              label="Studio WhatsApp number"
              value={value.whatsapp}
              change={(whatsapp) => set({ whatsapp })}
            />
            <Text
              label="Studio email"
              value={value.email}
              change={(email) => set({ email })}
            />
            <Text
              label="Approved website URL"
              value={value.website}
              change={(website) => set({ website })}
            />
          </div>
          <p className="text-muted">
            Leave default validity blank to require an explicit window on every
            quote. The proposed 15 days takes effect only if entered and
            approved.
          </p>
          <Section title="Required approved policy topics">
            {topics.map((topic) => (
              <Toggle
                key={topic}
                label={topic}
                value={value.requiredTopics.includes(topic)}
                change={(checked) =>
                  set({
                    requiredTopics: checked
                      ? [...value.requiredTopics, topic]
                      : value.requiredTopics.filter((item) => item !== topic),
                  })
                }
              />
            ))}
          </Section>
          <Toggle
            label="Authorize managers to issue and share quotations"
            value={value.managerIssue}
            change={(managerIssue) => set({ managerIssue })}
          />
          <Toggle
            label="Authorize evidence-based offline acceptance by the owner"
            value={value.offlineAcceptance}
            change={(offlineAcceptance) => set({ offlineAcceptance })}
          />
          <Toggle
            label="Approve these quotation settings for use"
            value={value.approved}
            change={(approved) => set({ approved })}
          />
          <div>
            <Button className="btn primary">Save quotation settings</Button>
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {saved && <p role="status">Quotation settings saved.</p>}
      </form>
      <HistoricalReview />
    </Panel>
  );
}
