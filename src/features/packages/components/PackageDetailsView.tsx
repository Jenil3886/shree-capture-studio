import {
  discardConfirmation,
  useConfirmation,
} from '../../../app/providers/confirmation';
import { useAccount } from '../../auth/account';
import { useEffect, useState } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import { timeline } from './PackageDeliverables';
import {
  PackageReadiness,
  PackageServiceReview,
  type ReadinessBlocker,
  type ReviewSave,
} from './PackageReadiness';
import { QuotationConfiguration } from '../../quotations/components/QuotationConfiguration';
import { EstimateDefaults } from '../../estimates/pages/EstimateDefaults';
import ConfirmationDialog from '../../../components/feedback/ConfirmationDialog';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { Button } from '../../../components/ui/controls/Fields';
import {
  MoneyText,
  Section,
} from '../../estimates/components/StructuredFields';
import { Dialog, DialogActions, Panel } from '../../../components/ui/ui';
import {
  samplePdf,
  type PackageDetails,
  type PackageLibrary,
} from '../samplePackages';
import {
  type PackageView,
  type PackageActionRecord,
  packagePath,
} from '../packageNavigation';
import { usePackageWrite } from '../hooks/usePackageRequests';
import { PackageActions, PackageMenu } from './PackageLibraryActions';
import { PackageToolbar } from './PackageLibrary';

export function PackageDetailsView({
  closeShare,
  priceReview,
  removed,
  detail,
  library,
  view,
  done,
  reload,
  onArchived,
  owner,
  preview,
}: {
  closeShare: () => void;
  priceReview: boolean;
  removed: () => void;
  detail: PackageDetails;
  library: PackageLibrary;
  view?: PackageView;
  done: (id: string) => void;
  reload: () => void;
  onArchived: () => void;
  owner: boolean;
  preview: (item: PackageActionRecord) => void;
}) {
  const { busy, status, setStatus, write } = usePackageWrite();
  const { notify } = useAccount();
  const confirm = useConfirmation();
  const selected = detail.history.find(
    ({ version }) => version === detail.version,
  );
  const item = {
    id: detail.id,
    name: detail.data.name,
    version: detail.version,
    revision: detail.revision,
    totalPaise: detail.totalPaise,
    archived: detail.archived,
  };
  const category = library.categories.find(
    ({ id }) => id === detail.data.categoryId,
  );
  const latest = detail.version === detail.latest;
  const shareLink = selected?.link;
  const onWebsite =
    detail.websiteVersion !== undefined &&
    detail.publication.publicCatalogueEnabled;
  const blocked = detail.publication.blockers;
  const [review, setReview] = useState<ReadinessBlocker>();
  const [reviewDirty, setReviewDirty] = useState(false);
  const [timelinesAccepted, setTimelinesAccepted] = useState(false);
  const [policyBusy, setPolicyBusy] = useState(false);
  const timelineIds = new Set(
    blocked
      .filter(({ kind }) => kind === 'timeline')
      .map(({ outputId }) => outputId),
  );
  const deliveryEvents = detail.data.scope.events.map((event) => ({
    ...event,
    date: '',
    start: '',
    end: '',
    venue: '',
  }));
  const output = detail.data.scope.deliverables.find(
    ({ id }) => id === review?.outputId,
  );
  const reviewBusy = busy || policyBusy;
  const navigation = useBlocker(
    ({ currentLocation, nextLocation }) =>
      Boolean(review && (reviewDirty || reviewBusy)) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useEffect(() => {
    if (!review || (!reviewDirty && !reviewBusy)) return;
    const protect = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [review, reviewDirty, reviewBusy]);
  useEffect(() => {
    if (reviewBusy && navigation.state === 'blocked') navigation.reset();
  }, [navigation, reviewBusy]);

  function openReview(blocker: ReadinessBlocker) {
    setStatus('');
    setReviewDirty(false);
    setTimelinesAccepted(false);
    setReview(blocker);
  }
  function closeReview() {
    setReview(undefined);
    setReviewDirty(false);
  }
  function updated(text: string) {
    closeReview();
    notify({ kind: 'success', text });
    reload();
  }
  function editBlocker(blocker: ReadinessBlocker) {
    return packagePath(
      detail.id,
      '&edit=1&return=' +
        view +
        '&section=' +
        (blocker.section ?? 'pricing') +
        (blocker.section === 'details' ? '' : '&advanced=1') +
        (blocker.kind ? '&review=' + blocker.kind : '') +
        (blocker.eventId
          ? '&event=' + encodeURIComponent(blocker.eventId)
          : ''),
    );
  }
  function saveTimelines() {
    if (!owner || !timelinesAccepted || timelineIds.size < 2) return;
    const confirmDeliveryIds = detail.data.scope.deliverables
      .filter(({ id }) => timelineIds.has(id))
      .map(({ id }) => id);
    void write(
      '',
      {
        id: detail.id,
        revision: detail.revision,
        data: {
          ...detail.data,
          confirmedDeliveryIds: [
            ...new Set([
              ...(detail.data.confirmedDeliveryIds ?? []),
              ...confirmDeliveryIds,
            ]),
          ],
        },
        confirmDeliveryIds,
      },
      () => updated('Delivery timelines confirmed.'),
    );
  }
  function saveOutput(change: ReviewSave) {
    if (!output) return;
    const { data } = detail;
    const deliveryIds = (data.confirmedDeliveryIds ?? []).filter(
      (id) =>
        id !== output.id ||
        (change.output &&
          change.output.name === output.name &&
          change.output.quantity === output.quantity &&
          change.output.unit === output.unit &&
          change.output.notes === output.notes &&
          JSON.stringify(change.output.deadline) ===
            JSON.stringify(output.deadline)),
    );
    if (change.confirmTimeline && !deliveryIds.includes(output.id))
      deliveryIds.push(output.id);
    return write(
      '',
      {
        id: detail.id,
        revision: detail.revision,
        data: {
          ...data,
          confirmedDeliveryIds: deliveryIds,
          scope: {
            ...data.scope,
            deliverables: data.scope.deliverables.flatMap((item) =>
              item.id === output.id
                ? change.output
                  ? [change.output]
                  : []
                : [item],
            ),
            milestones: change.output
              ? data.scope.milestones
              : data.scope.milestones.map((entry) =>
                  entry.due.sourceId === output.id
                    ? { ...entry, due: { ...entry.due, sourceId: undefined } }
                    : entry,
                ),
          },
        },
        ...(change.confirmTimeline && { confirmDeliveryIds: [output.id] }),
        ...(change.confirmService && { confirmService: change.confirmService }),
      },
      () => {
        if (!change.output) removed();
        updated(
          change.output
            ? 'Service details saved.'
            : 'Service removed. Review the unchanged package price.',
        );
      },
      !change.output,
    );
  }

  async function transition(
    action: 'publish' | 'hide-website' | 'withdraw' | 'unpublish',
    channel?: 'share' | 'website',
    inConfirmation = false,
  ) {
    await write(
      '/' + detail.id + '/actions',
      { action, channel, revision: detail.revision, version: detail.version },
      () => {
        const message =
          action === 'hide-website'
            ? 'Package removed from the website.'
            : action === 'withdraw'
              ? 'Share link withdrawn.'
              : action === 'unpublish'
                ? 'All share links withdrawn.'
                : channel === 'share'
                  ? 'Share link ready.'
                  : 'Package is now on the website.';
        if (channel !== 'share') notify({ kind: 'success', text: message });
        reload();
      },
      inConfirmation,
    );
  }

  function revoke(entry?: number) {
    confirm({
      title: entry ? 'Withdraw this share link?' : 'Withdraw all share links?',
      description: entry
        ? 'This version will no longer be accessible from its share link. Its saved PDF stays in Studio.' +
          (detail.websiteVersion === entry
            ? ' This will also remove this version from the website.'
            : '')
        : 'Shared links will stop working and the package will be removed from the website. Studio keeps all saved quotations.',
      details: [{ label: 'Package', value: item.name }],
      danger: true,
      confirmLabel: entry ? 'Withdraw link' : 'Withdraw all links',
      onConfirm: () =>
        transition(entry ? 'withdraw' : 'unpublish', undefined, true),
    });
  }

  const readiness = (
    <PackageReadiness
      blockers={blocked}
      website={view === 'website'}
      review={openReview}
      edit={editBlocker}
    />
  );
  const progress = (
    <>
      {busy && <p role="status">Updating package…</p>}
      {status && (
        <p role="alert" className="text-danger">
          {status}
        </p>
      )}
    </>
  );
  const [copyStatus, setCopyStatus] = useState('');
  return (
    <>
      {view === 'share' ? (
        <Dialog
          title="Share Package"
          busy={busy}
          dirty={false}
          onClose={closeShare}
        >
          <div className="package-share">
            <div className="package-share-summary">
              <div>
                <h3 id="package-distribution-title" tabIndex={-1}>
                  {item.name}
                </h3>
                {category?.name !== item.name && (
                  <p className="text-muted">{category?.name}</p>
                )}
              </div>
              <strong className="package-price">
                <MoneyText paise={item.totalPaise} />
              </strong>
            </div>
            {detail.archived ? (
              <p>Archived packages cannot be shared.</p>
            ) : shareLink ? (
              <>
                <PackageReadiness
                  blockers={[]}
                  website={false}
                  review={openReview}
                  edit={editBlocker}
                />
                <div className="package-share-actions">
                  <PackageActions
                    link={shareLink}
                    name={item.name}
                    message={detail.data.whatsapp}
                    feedback={setCopyStatus}
                    quotation={{
                      withdraw: owner
                        ? () => revoke(detail.version)
                        : undefined,
                      tools: library.pdf && (
                        <>
                          <Button className="btn" onClick={() => preview(item)}>
                            <WorkspaceIcon name="eye" className="size-4" />
                            Preview Quotation
                          </Button>
                          <a
                            className="btn"
                            href={
                              samplePdf(item.id, item.version) + '?download=1'
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            <WorkspaceIcon name="download" className="size-4" />
                            Download PDF
                          </a>
                        </>
                      ),
                    }}
                  />
                </div>
                {copyStatus && <p role="status">{copyStatus}</p>}
              </>
            ) : !latest ? (
              <Link className="btn" to={packagePath(item.id, '&view=share')}>
                Open the latest package
              </Link>
            ) : !owner ? (
              <p>Ask a Studio Owner to create a share link.</p>
            ) : (
              <>
                {readiness}
                {(priceReview || !!detail.excludedServices?.length) &&
                  !selected?.publishedAt && (
                    <p className="text-warning text-sm">
                      A service was removed or excluded. The total is unchanged.{' '}
                      <Link
                        className="underline"
                        to={packagePath(
                          item.id,
                          '&edit=1&section=pricing&return=share',
                        )}
                      >
                        Review price
                      </Link>
                    </p>
                  )}
                <Button
                  className="btn primary"
                  disabled={busy || blocked.length > 0}
                  onClick={() => void transition('publish', 'share')}
                >
                  <WorkspaceIcon name="share" className="size-4" />
                  Create Share Link
                </Button>
              </>
            )}
            {progress}
          </div>
        </Dialog>
      ) : (
        <Panel title={item.name}>
          <div className="stack">
            <div className="package-record">
              <div>
                <p className="package-category">{category?.name}</p>
                <strong className="package-price">
                  <MoneyText paise={detail.totalPaise} />
                </strong>
              </div>
              <span
                className={
                  'status-chip ' +
                  (onWebsite ? 'status-positive' : 'status-pending')
                }
              >
                {detail.archived
                  ? 'Archived'
                  : onWebsite
                    ? 'On website'
                    : shareLink
                      ? 'Link available'
                      : 'Studio only'}
              </span>
              <PackageMenu
                item={item}
                owner={owner}
                archived={detail.archived}
                done={done}
                onArchived={onArchived}
              />
            </div>
            {!!detail.excludedServices?.length && !selected?.publishedAt && (
              <div className="text-sm text-muted">
                {detail.excludedServices.map((item) => (
                  <p key={item.id}>
                    {item.name} ·{' '}
                    {item.status === 'disabled' ? 'Disabled' : 'Coming Soon'} ·
                    Excluded from quotations
                  </p>
                ))}
                {owner && (
                  <p>
                    Review the package price for the remaining services. The
                    total is unchanged.
                  </p>
                )}
              </div>
            )}
            {detail.clientDescription && (
              <p className="package-notes">{detail.clientDescription}</p>
            )}
            <PackageToolbar
              item={item}
              library={library}
              canEdit={latest && !detail.archived}
              canUse={!detail.archived}
              canManageWebsite={
                owner && latest && !detail.archived && view !== 'website'
              }
              preview={preview}
            />
            {view === 'history' || !latest ? (
              <Section title="Version History" expanded>
                <ul className="sample-history">
                  {detail.history.map((entry) => (
                    <li key={entry.version}>
                      <Link
                        to={packagePath(
                          detail.id,
                          '&view=history&version=' + entry.version,
                        )}
                        aria-current={
                          entry.version === detail.version ? 'page' : undefined
                        }
                      >
                        Version {entry.version}
                      </Link>
                      <span>
                        {new Date(entry.savedAt).toLocaleDateString()} ·{' '}
                        {entry.withdrawn
                          ? 'Withdrawn'
                          : entry.publishedAt
                            ? 'Issued'
                            : 'Saved'}
                      </span>
                    </li>
                  ))}
                </ul>
                {owner &&
                  !detail.archived &&
                  selected?.publishedAt &&
                  !selected.withdrawn && (
                    <Button
                      className="btn"
                      onClick={() => revoke(detail.version)}
                    >
                      Withdraw this version
                    </Button>
                  )}
                {owner &&
                  !detail.archived &&
                  detail.history.some(
                    (entry) => entry.publishedAt && !entry.withdrawn,
                  ) && (
                    <Button className="btn" onClick={() => revoke()}>
                      Withdraw all share links
                    </Button>
                  )}
              </Section>
            ) : null}
            {!detail.archived && view === 'website' && (
              <section
                className="package-distribution"
                aria-labelledby="package-distribution-title"
              >
                <h3 id="package-distribution-title" tabIndex={-1}>
                  <WorkspaceIcon name="website" className="size-4" />
                  Website Visibility
                </h3>
                <p className="text-muted">
                  Show this package in the public catalogue. New saves stay in
                  Studio until you update the website listing.
                </p>
                {onWebsite && (
                  <p role="status">
                    {detail.websiteVersion === detail.version
                      ? 'This package is on the website.'
                      : 'An earlier quotation is on the website.'}
                  </p>
                )}
                {!detail.publication.publicCatalogueEnabled && (
                  <p>The website package catalogue is disabled.</p>
                )}
                {!owner ? (
                  <p>Ask a Studio Owner to manage the website listing.</p>
                ) : !latest ? (
                  <Link
                    className="btn"
                    to={packagePath(item.id, '&view=website')}
                  >
                    Open the latest package
                  </Link>
                ) : (
                  detail.publication.publicCatalogueEnabled &&
                  detail.websiteVersion !== detail.version && (
                    <>
                      {readiness}
                      <div>
                        <Button
                          className="btn primary"
                          disabled={busy || blocked.length > 0}
                          onClick={() => void transition('publish', 'website')}
                        >
                          {onWebsite
                            ? 'Update Website Listing'
                            : 'Show on Website'}
                        </Button>
                      </div>
                    </>
                  )
                )}
                {owner && detail.websiteVersion !== undefined && (
                  <div>
                    <Button
                      className="btn"
                      disabled={busy}
                      onClick={() => void transition('hide-website')}
                    >
                      Hide from Website
                    </Button>
                  </div>
                )}
                {progress}
              </section>
            )}
          </div>
        </Panel>
      )}
      {review?.target === 'policies' && (
        <Dialog
          title={
            review.kind === 'tax'
              ? 'Review Studio tax policy'
              : 'Set up business & contact details'
          }
          subtitle="These details are shared by all applicable Studio quotations."
          onClose={closeReview}
          size="wide"
          dirty={reviewDirty}
          busy={policyBusy}
        >
          <QuotationConfiguration
            taxFirst={review.kind === 'tax'}
            onApproved={() => updated('Studio quotation details approved.')}
            onDirtyChange={setReviewDirty}
            onBusyChange={setPolicyBusy}
          />
        </Dialog>
      )}
      {review?.target === 'defaults' && (
        <Dialog
          title="Studio terms, payments & rates"
          onClose={closeReview}
          size="wide"
          busy={policyBusy}
        >
          <EstimateDefaults
            onApproved={() => updated('Studio terms and rates approved.')}
            onBusyChange={setPolicyBusy}
            onDirtyChange={setReviewDirty}
          />
        </Dialog>
      )}
      {review?.target === 'runtime' && (
        <Dialog title="Set up quotation PDFs" onClose={closeReview}>
          <div className="stack">
            <p>
              Ask the Studio administrator to configure the PDF renderer. For
              local development, set <code>QUOTATION_CHROME</code> and{' '}
              <code>QUOTATION_STORAGE_DIR</code> for the API, then restart it.
            </p>
            <div>
              <Button
                type="button"
                className="btn primary"
                onClick={() => {
                  closeReview();
                  reload();
                }}
              >
                Check again
              </Button>
            </div>
          </div>
        </Dialog>
      )}
      {review?.kind === 'package-tax' && (
        <Dialog
          title="Review package tax wording"
          onClose={closeReview}
          busy={busy}
          dirty={false}
        >
          <div className="stack">
            {detail.data.scope.tax.note && <p>{detail.data.scope.tax.note}</p>}
            <p>
              Use the centrally approved wording, or edit this package if your
              accountant approved different wording.
            </p>
            <div className="package-review-actions">
              <Button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={() => {
                  void write(
                    '',
                    {
                      id: detail.id,
                      revision: detail.revision,
                      data: { ...detail.data, inheritTax: true },
                    },
                    () => updated('Package now uses Studio tax wording.'),
                  );
                }}
              >
                Use Studio tax wording
              </Button>
              <Link className="btn" to={editBlocker(review)}>
                Edit package tax wording
              </Link>
            </div>
            {status && (
              <p role="alert" className="text-danger">
                {status}
              </p>
            )}
          </div>
        </Dialog>
      )}
      {review?.kind === 'timelines' && (
        <Dialog
          title="Review delivery timelines"
          onClose={closeReview}
          busy={busy}
          dirty={timelinesAccepted}
        >
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              saveTimelines();
            }}
          >
            <p>
              Check each delivery commitment before using these timelines in a
              quotation.
            </p>
            <dl className="package-timeline-review">
              {detail.data.scope.deliverables
                .filter(({ id }) => timelineIds.has(id))
                .map((item) => (
                  <div key={item.id}>
                    <dt>{item.name}</dt>
                    <dd>{timeline(item.deadline, deliveryEvents)}</dd>
                  </div>
                ))}
            </dl>
            <label className="package-check">
              <input
                type="checkbox"
                checked={timelinesAccepted}
                disabled={busy}
                onChange={(event) => {
                  setTimelinesAccepted(event.target.checked);
                  setReviewDirty(event.target.checked);
                }}
              />
              I confirm the delivery commitments shown above.
            </label>
            {status && (
              <p role="alert" className="text-danger">
                {status}
              </p>
            )}
            <DialogActions>
              <Link className="btn" to={editBlocker(review)}>
                Edit deliverables
              </Link>
              <Button
                className="btn primary"
                type="submit"
                disabled={busy || !timelinesAccepted}
              >
                {busy ? 'Confirming…' : 'Confirm timelines'}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {output && review && (
        <PackageServiceReview
          item={output}
          events={deliveryEvents}
          service={review.kind === 'service'}
          sensitive={
            detail.sensitiveDeliverableIds?.includes(output.id) ?? false
          }
          pendingTimeline={
            detail.pendingDeliveryIds?.includes(output.id) ?? false
          }
          busy={busy}
          error={status}
          close={closeReview}
          save={saveOutput}
          onDirtyChange={setReviewDirty}
        />
      )}
      {!reviewBusy && navigation.state === 'blocked' && (
        <ConfirmationDialog
          options={{
            ...discardConfirmation,
            onConfirm: () => {
              closeReview();
              navigation.proceed();
            },
          }}
          onClose={() => navigation.reset()}
        />
      )}
    </>
  );
}
