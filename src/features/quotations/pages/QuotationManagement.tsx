import { quotationStateLabels } from '../../estimates/structuredEstimate';
import { useAccount } from '../../auth/account';
import { useConfirmation } from '../../../app/providers/confirmation';
import { useStudio } from '../../../store/store';
import {
  DefaultsWarning,
  useEstimateDefaults,
} from '../../estimates/components/EstimateStandard';
import { BookingOperations } from '../../bookings/pages/BookingOperations';
import { useEffect, useState } from 'react';
import { money } from '../../../utils/currency';
import { uid } from '../../../types/model';
import { type Version } from '../../estimates/structuredEstimate';
import { Button, Input } from '../../../components/ui/controls/Fields';
import { Field, Panel } from '../../../components/ui/ui';
import {
  Choice,
  Num,
  Section,
  Text,
} from '../../estimates/components/StructuredFields';
import { dueText } from '../../estimates/components/StructuredTimingFields';
import { useQuotationsEnabled } from '../hooks/useQuotationStatus';
import {
  type Detail,
  api,
  message,
  time,
  archivedDownload,
} from '../quotationModels';
import { Toggle } from '../components/QuotationConfiguration';

export function QuotationManagement({
  saved,
  onAccepted,
  currentVersion,
}: {
  saved: Version;
  onAccepted: (accepted: boolean) => void;
  currentVersion?: number;
}) {
  const enabled = useQuotationsEnabled();
  const confirm = useConfirmation();
  const { notify, session } = useAccount();
  const scoped = session.role === 'custom';
  const { refresh: refreshWorkspace } = useStudio();
  const defaults = useEstimateDefaults(
    undefined,
    enabled === true && (!scoped || session.access?.estimates?.issue === true),
  );
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, refresh] = useState(0);
  const [link, setLink] = useState('');
  const [preview, setPreview] = useState<{ key: string; html: string }>();
  const [validated, setValidated] = useState<{
    key: string;
    requestId: string;
  }>();
  const [issuedFor, setIssuedFor] = useState(saved.client.name);
  const [address, setAddress] = useState('');
  const [validityDays, setValidity] = useState<number>();
  const [exceptionReason, exception] = useState('');
  const [disclosure, setDisclosure] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [policiesReviewed, review] = useState(false);
  const [confirmedVersion, confirmTimelines] = useState<string>();
  const revisionKey = saved.quoteId + ':' + saved.version;
  const deadlines = saved.estimate.showDeliveryTimelines
    ? saved.estimate.deliverables.filter((item) => item.deadline)
    : [];
  const needsConfirmation =
    deadlines.length > 0 && confirmedVersion !== revisionKey;
  const [supersede, setSupersede] = useState(false);
  const [offline, setOffline] = useState(false);
  const [offlineMethod, setOfflineMethod] = useState('in-person');
  const [identity, setIdentity] = useState('');
  const [date, setDate] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    let timer: number | undefined;
    const load = () => {
      void api<Detail>(saved.quoteId, undefined, abort.signal)
        .then((result) => {
          if (abort.signal.aborted) return;
          setDetail(result);
          if (
            result.issues.some(
              (item) =>
                item.artifact === 'pending' || item.artifact === 'processing',
            )
          )
            timer = window.setTimeout(load, 1200);
        })
        .catch((cause) => {
          if (!abort.signal.aborted) setError(message(cause));
        });
    };
    load();
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [enabled, saved.quoteId, reload]);
  useEffect(() => {
    onAccepted(detail?.accepted ?? false);
  }, [detail?.accepted, onAccepted]);
  if (!enabled) return null;
  const selected = detail?.issues.find(
    (item) => item.version === saved.version,
  );
  const active = detail?.issues.find((item) => item.active);
  const input = {
    quoteId: saved.quoteId,
    version: saved.version,
    issuedFor,
    verificationAddress: address,
    validityDays,
    exceptionReason,
    disclosure,
    exclusions,
    policiesReviewed,
    ...(deadlines.length &&
      !needsConfirmation && { deliveryTimelinesConfirmed: true }),
    supersede,
  };
  const fingerprint = JSON.stringify(input);
  const canIssue =
    detail?.authorized &&
    (!scoped || session.access?.estimates?.issue) &&
    detail.approved &&
    defaults.data?.missing.length === 0 &&
    !detail.accepted &&
    !selected &&
    saved.version === currentVersion;
  const scope = { quoteId: saved.quoteId, version: saved.version };
  async function run(work: () => Promise<void>, inConfirmation = false) {
    setError('');
    setNote('');
    setBusy(true);
    try {
      await work();
    } catch (cause) {
      if (inConfirmation) throw cause;
      setError(message(cause));
    } finally {
      setBusy(false);
      refresh((n) => n + 1);
    }
  }
  const text =
    'Shree Capture quotation ' +
    (selected?.number || saved.number || '') +
    ' · Revision ' +
    saved.version +
    '\n' +
    link;
  return (
    <>
      {detail?.acceptance && (
        <BookingOperations
          quoteId={saved.quoteId}
          version={detail.acceptance.version}
        />
      )}
      <Panel title="Quotation issuance and client activity">
        <div className="stack">
          {!detail && !error && <p role="status">Checking quotation status…</p>}
          {detail?.accepted && (
            <p role="status">
              This revision is accepted. Commercial changes require an
              amendment.
            </p>
          )}
          {detail &&
            !selected &&
            !detail.accepted &&
            (defaults.data?.missing.length ? (
              <DefaultsWarning />
            ) : defaults.error ? (
              <p role="status">{defaults.error}</p>
            ) : null)}
          {detail && !detail.approved && (
            <p>Approve the quotation settings before issuing.</p>
          )}
          {detail?.issues.length ? (
            <ul className="structured-list">
              {detail.issues.map((item) => (
                <li key={item.version}>
                  <strong>
                    {item.number && item.number + ' · '}V{item.version} ·{' '}
                    {quotationStateLabels[item.state] ?? item.state}
                  </strong>{' '}
                  · PDF {item.artifact}
                  {' · expires ' + time(item.expiry)}
                  {item.viewedAt && ' · viewed ' + time(item.viewedAt)}
                  {item.sentAt && ' · sent ' + time(item.sentAt)}
                  {!scoped &&
                    item.artifact === 'ready' &&
                    detail.authorized && (
                      <>
                        {' · '}
                        <a
                          className="text-accent"
                          href={archivedDownload(saved.quoteId, item)}
                        >
                          Archived PDF V{item.version}
                        </a>
                      </>
                    )}
                </li>
              ))}
            </ul>
          ) : null}
          {selected && selected.milestones.length > 0 && (
            <p>
              First agreed instalment · {selected.milestones[0].name} ·{' '}
              {money(selected.milestones[0].amountPaise / 100)} ·{' '}
              {selected.milestones[0].due}
            </p>
          )}
          {canIssue && (
            <Section title="Validate and issue this revision">
              <form
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    const requestId =
                      validated?.key === fingerprint
                        ? validated.requestId
                        : uid();
                    const result = await api<{
                      previewHtml: string;
                      checks: {
                        field: string;
                        severity: string;
                        message: string;
                      }[];
                    }>('preview', { ...input, requestId });
                    setPreview({ key: fingerprint, html: result.previewHtml });
                    if (result.checks.length) {
                      setNote(
                        result.checks
                          .map(
                            (x) =>
                              x.severity + ' · ' + x.field + ' — ' + x.message,
                          )
                          .join(' '),
                      );
                      setValidated(
                        result.checks.some((x) => x.severity === 'error') ||
                          !exceptionReason.trim()
                          ? undefined
                          : { key: fingerprint, requestId },
                      );
                      return;
                    }
                    setValidated({ key: fingerprint, requestId });
                    setNote(
                      'Quotation validated. Review the saved staff preview before issuing.',
                    );
                  });
                }}
              >
                <fieldset className="stack" disabled={busy}>
                  <div className="structured-grid">
                    <Text
                      label="Recipient identity"
                      value={issuedFor}
                      required
                      change={setIssuedFor}
                    />
                    <Field label="Verified recipient email">
                      <Input
                        type="email"
                        value={address}
                        required
                        onChange={(event) => setAddress(event.target.value)}
                      />
                    </Field>
                    <Num
                      label={
                        'Offer validity days' +
                        (detail.validityDays
                          ? ' (approved default ' + detail.validityDays + ')'
                          : '')
                      }
                      value={validityDays}
                      min={1}
                      max={90}
                      optional={!!detail.validityDays}
                      change={setValidity}
                    />
                  </div>
                  <Text
                    label="Client-visible notes and tentative details"
                    value={disclosure}
                    change={setDisclosure}
                    multiline
                  />
                  {session.role === 'owner' && (
                    <Text
                      label="Owner exception reason for warnings (private)"
                      value={exceptionReason}
                      change={exception}
                    />
                  )}
                  <Text
                    label="Client-visible exclusions"
                    value={exclusions}
                    change={setExclusions}
                    multiline
                  />
                  {!!deadlines.length && (
                    <div className="stack">
                      {deadlines.map((item) => (
                        <p key={item.id}>
                          {item.name} ·{' '}
                          {dueText(
                            item.deadline,
                            saved.estimate.events,
                            saved.estimate.deliverables,
                          )}
                        </p>
                      ))}
                      <Toggle
                        label="I confirm these delivery commitments for the client"
                        value={!needsConfirmation}
                        change={(checked) =>
                          confirmTimelines(checked ? revisionKey : undefined)
                        }
                      />
                    </div>
                  )}
                  <Toggle
                    label="I reviewed and approve the exact terms and client-visible content for issuance"
                    value={policiesReviewed}
                    change={review}
                  />
                  {active && (
                    <Toggle
                      label={'Supersede issued revision V' + active.version}
                      value={supersede}
                      change={setSupersede}
                    />
                  )}
                  <div className="structured-actions">
                    <Button
                      className="btn"
                      disabled={!policiesReviewed || needsConfirmation}
                    >
                      Validate quotation
                    </Button>
                    {preview?.key === fingerprint && (
                      <iframe
                        sandbox=""
                        title="Client proposal preview"
                        className="h-[65vh] w-full rounded-lg bg-white"
                        srcDoc={preview.html}
                      />
                    )}
                    {validated?.key === fingerprint && (
                      <Button
                        className="btn primary"
                        type="button"
                        onClick={() =>
                          void run(async () => {
                            await api('issue', {
                              ...input,
                              requestId: validated.requestId,
                            });
                            refreshWorkspace();
                            setNote(
                              'Quotation issued for rendering. Sharing is available after the PDF is verified.',
                            );
                          })
                        }
                      >
                        Issue quotation
                      </Button>
                    )}
                  </div>
                </fieldset>
              </form>
            </Section>
          )}
          {selected && detail?.authorized && (
            <div className="structured-actions">
              {!scoped &&
                ['failed', 'pending', 'processing'].includes(
                  selected.artifact ?? '',
                ) && (
                  <Button
                    className="btn"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await api('action', { ...scope, action: 'retry' });
                        setNote('PDF recovery requested.');
                      })
                    }
                  >
                    Retry PDF generation
                  </Button>
                )}
              {!scoped && selected.artifact === 'damaged' && (
                <Button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api('action', { ...scope, action: 'repair' });
                      setNote('Original archive verified.');
                    })
                  }
                >
                  Reconcile restored PDF
                </Button>
              )}
              {(!scoped || session.access?.estimates?.share) &&
                selected.artifact === 'ready' &&
                (selected.state === 'issued' ||
                  selected.state === 'accepted') && (
                  <Button
                    className="btn primary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const result = await api<{ url: string }>('share', {
                          ...scope,
                          readOnly: selected.state === 'accepted',
                        });
                        setLink(result.url);
                        setNote(
                          'Private link generated. Previous links for this revision were revoked.',
                        );
                      })
                    }
                  >
                    {selected.state === 'accepted'
                      ? 'Generate accepted agreement link'
                      : 'Generate or rotate secure link'}
                  </Button>
                )}
              {!scoped && selected.state === 'issued' && (
                <Button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api('action', { ...scope, action: 'sent' });
                      setNote('Marked sent.');
                    })
                  }
                >
                  Mark sent
                </Button>
              )}
              {!scoped &&
                !['revoked', 'expired', 'superseded'].includes(
                  selected.state,
                ) && (
                  <Button
                    className="btn"
                    destructive
                    disabled={busy}
                    onClick={() =>
                      confirm({
                        title: 'Revoke quotation access?',
                        description:
                          'Existing client links for this quotation revision will stop working.',
                        confirmLabel: 'Revoke access',
                        busyLabel: 'Revoking access…',
                        icon: 'lock',
                        danger: true,
                        details: [
                          { label: 'Client', value: saved.client.name },
                          {
                            label: 'Quotation',
                            value:
                              selected.number ||
                              saved.number ||
                              'Revision ' + saved.version,
                          },
                          { label: 'Revision', value: saved.version },
                        ],
                        onConfirm: () =>
                          run(async () => {
                            await api('action', { ...scope, action: 'revoke' });
                            setLink('');
                            notify({
                              kind: 'success',
                              text: 'Client access revoked.',
                            });
                          }, true),
                      })
                    }
                  >
                    Revoke client access
                  </Button>
                )}
              {detail.offlineEnabled && selected.state === 'issued' && (
                <Button className="btn" onClick={() => setOffline(!offline)}>
                  Record offline acceptance
                </Button>
              )}
            </div>
          )}
          {link && (
            <div className="stack">
              <Field label="Private quotation link">
                <Input readOnly value={link} />
              </Field>
              <div className="structured-actions">
                <Button
                  className="btn"
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(link)
                      .then(() => setNote('Link copied.'))
                      .catch(() =>
                        setNote('Select the link field and copy it manually.'),
                      )
                  }
                >
                  Copy secure client link
                </Button>
                <a
                  className="btn"
                  href={'https://wa.me/?text=' + encodeURIComponent(text)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open WhatsApp draft
                </a>
              </div>
            </div>
          )}
          {offline &&
            selected?.state === 'issued' &&
            detail?.offlineEnabled && (
              <form
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  const requestId = uid();
                  confirm({
                    title: 'Record offline acceptance?',
                    description:
                      'Save the acceptance evidence against this exact revision. Booking confirmation is a separate step.',
                    confirmLabel: 'Record acceptance',
                    busyLabel: 'Recording acceptance…',
                    icon: 'check',
                    details: [
                      { label: 'Client identity', value: identity },
                      { label: 'Revision', value: saved.version },
                      { label: 'Method', value: offlineMethod },
                      {
                        label: 'Accepted at',
                        value: time(new Date(date).toISOString()),
                      },
                    ],
                    onConfirm: () =>
                      run(async () => {
                        await api('offline', {
                          ...scope,
                          requestId,
                          identity,
                          method: offlineMethod,
                          acceptedAt: new Date(date).toISOString(),
                          reference,
                          reason,
                          checksum: selected.checksum,
                        });
                        setOffline(false);
                        notify({
                          kind: 'success',
                          text: 'Offline acceptance recorded.',
                        });
                      }, true),
                  });
                }}
              >
                <div className="structured-grid">
                  <Text
                    label="Accepting client identity"
                    value={identity}
                    required
                    change={setIdentity}
                  />
                  <Choice
                    label="Acceptance method"
                    value={offlineMethod}
                    choices={['in-person', 'whatsapp', 'email']}
                    change={setOfflineMethod}
                  />
                  <Field label="Acceptance date and time in your device timezone">
                    <Input
                      type="datetime-local"
                      required
                      value={date}
                      onChange={(event) => setDate(event.target.value)}
                    />
                  </Field>
                  <Text
                    label="Private evidence reference"
                    value={reference}
                    required
                    change={setReference}
                  />
                </div>
                <Text
                  label="Reason and verification notes"
                  value={reason}
                  required
                  change={setReason}
                />
                <div>
                  <Button className="btn primary" disabled={busy}>
                    Save offline acceptance evidence
                  </Button>
                </div>
              </form>
            )}
          {detail?.acceptance && (
            <p>
              Accepted V{detail.acceptance.version} · {detail.acceptance.method}{' '}
              · {time(detail.acceptance.acceptedAt)}
            </p>
          )}
          {!!detail?.activity.length && (
            <Section title="Quotation activity and revision requests">
              <ul className="structured-list">
                {detail.activity.map((item, index) => (
                  <li key={item.timestamp + ':' + index}>
                    V{item.version} ·{' '}
                    {quotationStateLabels[item.type] ?? item.type} ·{' '}
                    {time(item.timestamp)}
                    {item.message && (
                      <p className="whitespace-pre-wrap">{item.message}</p>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          {note && <p role="status">{note}</p>}
        </div>
      </Panel>
    </>
  );
}
