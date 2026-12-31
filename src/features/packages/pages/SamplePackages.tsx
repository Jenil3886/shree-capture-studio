import { LoadingCards } from '../../../components/ui/loading/LoadingSkeleton';
import PackageTransfer from '../components/PackageTransfer';
import { privateStorage } from '../../auth/privateSession';
import { useAccount } from '../../auth/account';
import { EstimateNavigation } from '../../estimates/components/EstimateNavigation';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { Button, Input } from '../../../components/ui/controls/Fields';
import { Section } from '../../estimates/components/StructuredFields';
import {
  Action,
  Dialog,
  DialogActions,
  Heading,
  Panel,
} from '../../../components/ui/ui';
import type { Defaults } from '../../estimates/components/EstimateStandard';
import {
  structuredRequest,
  type CatalogEntry,
} from '../../estimates/structuredEstimate';
import {
  categoryPdf,
  samplePdf,
  type PackageDetails,
  type PackageLibrary,
} from '../samplePackages';
import '../../estimates/pages/structured-estimate.css';
import './sample-packages.css';
import {
  type PackageActionRecord,
  type EditorSection,
  packagePath,
} from '../packageNavigation';
import { usePackageRead } from '../hooks/usePackageRequests';
import { PackageDetailsView } from '../components/PackageDetailsView';
import { CategoryEditor, PackageList } from '../components/PackageLibrary';
import { PackageEditor } from '../components/PackageEditor';
import { PackageActions } from '../components/PackageLibraryActions';

export default function SamplePackages() {
  const { role } = useAccount().session;
  const owner = role === 'owner';
  const [selectedPackages, setSelectedPackages] = useState<Set<string>>(
    new Set(),
  );
  const [params, setParams] = useSearchParams();
  const key = params.get('id');
  const version = params.get('version');
  const viewParam = params.get('view');
  const view =
    viewParam === 'share' || viewParam === 'website' || viewParam === 'history'
      ? viewParam
      : undefined;
  const [preview, setPreview] = useState<PackageActionRecord>();
  const requestedSection = params.get('section');
  const startSection: EditorSection =
    requestedSection === 'deliverables' || requestedSection === 'pricing'
      ? requestedSection
      : params.get('advanced') === '1'
        ? 'pricing'
        : 'details';
  const editing = params.get('edit') === '1' || params.get('new') === '1';
  const sharing = !!key && !editing && view === 'share';
  const [removedFrom, setRemovedFrom] = useState<string>();
  const closeShare = () =>
    setParams({}, { replace: true, preventScrollReset: true });
  const returnView = params.get('return');
  const returnTo =
    key && (returnView === 'share' || returnView === 'website')
      ? packagePath(key, '&view=' + returnView)
      : '/estimates/packages';
  const [savedFilters] = useState(() => {
    try {
      return new URLSearchParams(
        privateStorage().getItem('studio-package-filters') ?? '',
      );
    } catch {
      return new URLSearchParams();
    }
  });
  const [search, setSearch] = useState(savedFilters.get('q') ?? '');
  const [group, setGroup] = useState(savedFilters.get('category') ?? '');
  const [status, setStatus] = useState<
    'all' | 'draft' | 'published' | 'archived'
  >(() => {
    const value = savedFilters.get('status');
    return value === 'draft' || value === 'published' || value === 'archived'
      ? value
      : 'all';
  });
  useEffect(() => {
    try {
      privateStorage().setItem(
        'studio-package-filters',
        new URLSearchParams({ q: search, category: group, status }).toString(),
      );
    } catch {
      // The live library filters still work if the browser restricts storage.
    }
  }, [search, group, status]);
  const archived = status === 'archived';
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const reload = () => setAttempt((number) => number + 1);
  const query = new URLSearchParams({
    q: search,
    status,
    page: String(page),
    ...(group && { category: group }),
  });
  const library = usePackageRead<PackageLibrary>('?' + query, attempt);
  // Revalidate the current revision and link on every opening, including after withdrawal.
  const location = useLocation();
  const detail = usePackageRead<PackageDetails>(
    key ? '/' + key + (version ? '?version=' + version : '') : undefined,
    location.key + ':' + attempt,
  );
  const restoreReviewFocus = useRef(false);
  useEffect(() => {
    if (!restoreReviewFocus.current || !detail?.data) return;
    restoreReviewFocus.current = false;
    document
      .getElementById('package-distribution-title')
      ?.focus({ preventScroll: true });
  }, [detail?.data]);
  const [catalogue, setCatalogue] = useState<{
    items: CatalogEntry[];
    defaults?: Defaults;
  }>({ items: [] });
  useEffect(() => {
    if (!editing) return;
    const abort = new AbortController();
    void structuredRequest<{ items: CatalogEntry[] }>(
      'catalog',
      undefined,
      abort.signal,
    )
      .then(({ items }) => {
        if (!abort.signal.aborted)
          setCatalogue((current) => ({ ...current, items }));
      })
      .catch(() => {});
    void structuredRequest<Defaults>('defaults', undefined, abort.signal)
      .then((defaults) => {
        if (!abort.signal.aborted)
          setCatalogue((current) => ({ ...current, defaults }));
      })
      .catch(() => {});
    return () => abort.abort();
  }, [editing, attempt]);
  const [feedback, setFeedback] = useState('');
  function backToLibrary() {
    setParams({});
    reload();
  }
  function open(id: string) {
    setParams(
      {
        id,
        ...(editing &&
          (returnView === 'share' || returnView === 'website') && {
            view: returnView,
          }),
      },
      { replace: editing },
    );
    reload();
  }
  const issue = library?.error || (!sharing && detail?.error);
  const selectedGroup = library?.data?.categories.find(
    (item) => item.id === group,
  );
  const record = detail?.data && library?.data && (
    <PackageDetailsView
      closeShare={closeShare}
      priceReview={removedFrom === key}
      removed={() => setRemovedFrom(key ?? undefined)}
      key={detail.data.id + ':' + detail.data.version}
      detail={detail.data}
      library={library.data}
      view={view}
      done={open}
      reload={() => {
        if (sharing && version && key)
          setParams(
            { id: key, view: 'share' },
            { replace: true, preventScrollReset: true },
          );
        restoreReviewFocus.current = true;
        reload();
      }}
      onArchived={backToLibrary}
      owner={owner}
      preview={setPreview}
    />
  );
  return (
    <div className="stack sample-library">
      <Heading
        title="Photography Packages"
        actions={
          <div className="structured-actions">
            {owner && !key && !editing && (
              <PackageTransfer
                selected={[...selectedPackages]}
                imported={() => {
                  setSelectedPackages(new Set());
                  reload();
                  setFeedback('Package import completed.');
                }}
              />
            )}
            {(key && !sharing) || editing ? (
              <Action to="/estimates/packages">Back to Packages</Action>
            ) : (
              <Action primary to="?new=1">
                New Package
              </Action>
            )}
          </div>
        }
      />
      <EstimateNavigation />
      {issue ? (
        <Panel title="Packages unavailable">
          <p role="alert">{issue}</p>
          <Button className="btn" onClick={reload}>
            Retry
          </Button>
        </Panel>
      ) : !library?.data || (key && !sharing && !detail?.data) ? (
        <LoadingCards label="Loading photography packages…" count={6} />
      ) : editing && !library.data.categories.length ? (
        <Panel title="Add a category for your first package">
          {owner ? (
            <CategoryEditor library={library.data} done={reload} />
          ) : (
            <p>Ask a Studio Owner to add a package category.</p>
          )}
        </Panel>
      ) : editing ? (
        <PackageEditor
          key={key ?? 'new'}
          library={library.data}
          detail={detail?.data}
          done={open}
          catalogue={catalogue}
          owner={owner}
          advanced={params.get('advanced') === '1'}
          startSection={startSection}
          initialOutput={params.get('output') ?? undefined}
          cancelTo={returnTo}
          initialEvent={params.get('event') ?? undefined}
          reviewKind={params.get('review') ?? undefined}
        />
      ) : !sharing && record ? (
        record
      ) : (
        <>
          <section className="package-library" aria-label="Package library">
            <div
              className="package-filters"
              role="group"
              aria-label="Package filters"
            >
              <div className="package-search">
                <WorkspaceIcon name="search" className="size-4" />
                <Input
                  className="input"
                  type="search"
                  aria-label="Search packages"
                  placeholder="Search packages…"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <select
                className="input"
                aria-label="Category"
                value={group}
                onChange={(event) => {
                  setGroup(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All categories</option>
                {library.data.categories.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                className="input"
                aria-label="Package status"
                value={status}
                onChange={(event) => {
                  const next = event.target.value;
                  if (
                    next === 'all' ||
                    next === 'draft' ||
                    next === 'published' ||
                    next === 'archived'
                  ) {
                    setStatus(next);
                    setPage(1);
                  }
                }}
              >
                <option value="all">Active</option>
                <option value="draft">Saved changes</option>
                <option value="published">Issued</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            {!library.data.pdf && (
              <p className="text-muted">
                Configure the quotation PDF runtime to enable preview and
                download.
              </p>
            )}
            {!library.data.conversionEnabled && (
              <p className="text-muted">
                Enable structured quotations to create client estimates from
                packages.
              </p>
            )}
            {selectedGroup && !archived && (
              <Section title="Share website category">
                <div className="structured-actions" aria-label="Share category">
                  <PackageActions
                    key={selectedGroup.id}
                    link={selectedGroup.link}
                    name={selectedGroup.name}
                    feedback={setFeedback}
                  />
                  {library.data.pdf && (
                    <a
                      className="btn"
                      href={categoryPdf(selectedGroup.id) + '?download=1'}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download published category PDF
                    </a>
                  )}
                </div>
              </Section>
            )}
            {selectedPackages.size > 0 && (
              <p className="text-sm text-muted" role="status">
                {selectedPackages.size} selected for export.{' '}
                <Button
                  className="btn"
                  onClick={() => setSelectedPackages(new Set())}
                >
                  Clear selection
                </Button>
              </p>
            )}
            {feedback && <p role="status">{feedback}</p>}
            {library.data.packages.length ? (
              <PackageList
                library={library.data}
                selected={selectedPackages}
                selectionReady={
                  library.path === '?' + query &&
                  library.attempt === attempt &&
                  !!library.data.matchingIds
                }
                selectAll={(checked) =>
                  setSelectedPackages(
                    new Set(checked ? library.data?.matchingIds : []),
                  )
                }
                toggle={(id) =>
                  setSelectedPackages((current) => {
                    const next = new Set(current);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                archived={archived}
                owner={owner}
                preview={setPreview}
                done={open}
                reload={reload}
              />
            ) : (
              <p>
                No packages found.{' '}
                {owner &&
                  !library.data.categories.length &&
                  'Create a category to start.'}
              </p>
            )}
            {(page > 1 || library.data.more) && (
              <div className="structured-actions">
                {page > 1 && (
                  <Button className="btn" onClick={() => setPage(page - 1)}>
                    Previous
                  </Button>
                )}
                {library.data.more && (
                  <Button className="btn" onClick={() => setPage(page + 1)}>
                    Next
                  </Button>
                )}
              </div>
            )}
          </section>
          {owner && (
            <Section title="Manage categories">
              <CategoryEditor library={library.data} done={reload} />
            </Section>
          )}
        </>
      )}
      {sharing &&
        (record || (
          <Dialog title="Share Package" onClose={closeShare}>
            {detail?.error || library?.error ? (
              <>
                <p role="alert">{detail?.error || library?.error}</p>
                <Button className="btn" onClick={reload}>
                  Retry
                </Button>
              </>
            ) : (
              <p role="status">Checking package…</p>
            )}
          </Dialog>
        ))}
      {preview && (
        <Dialog
          title="Preview Quotation"
          subtitle={preview.name}
          size="wide"
          onClose={() => setPreview(undefined)}
        >
          <iframe
            className="sample-preview"
            title={'Photography quotation for ' + preview.name}
            src={samplePdf(preview.id, preview.version)}
          />
          <p className="package-mobile-preview text-muted">
            Open the quotation in your device’s PDF viewer.
          </p>
          <DialogActions>
            {!preview.archived && !sharing && (
              <Link
                className="btn"
                to={packagePath(
                  preview.id,
                  '&view=share&version=' + preview.version,
                )}
                onClick={() => setPreview(undefined)}
              >
                Share Package
              </Link>
            )}
            <a
              className="btn"
              href={samplePdf(preview.id, preview.version)}
              target="_blank"
              rel="noreferrer"
            >
              Open PDF
            </a>
            <a
              className="btn primary"
              href={samplePdf(preview.id, preview.version) + '?download=1'}
              target="_blank"
              rel="noreferrer"
            >
              Download PDF
            </a>
          </DialogActions>
        </Dialog>
      )}
    </div>
  );
}
