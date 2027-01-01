import { localSnapshotLabel } from '../localSite';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Dialog } from '../../../components/ui/ui';
import { Link, useBlocker, useParams, useSearchParams } from 'react-router-dom';
import { useAccount, useAccountGuard } from '../../auth/account';
import {
  useConfirmation,
  discardConfirmation,
} from '../../../app/providers/confirmation';
import { EditorForm } from '../components/EditorForm';
import { Preview } from '../components/Preview';
import { Feedback, PageTitle, Primary } from '../components/Shell';
import { problem, readWebsite, useWebsiteRead, websiteCommand } from '../api';
import { exactPath, localSiteOrigin } from '../localSite';
import {
  access,
  names,
  routeFor,
  showDate,
  type Draft,
  type EditorValue,
  type MediaChoice,
  type Revision,
} from '../model';

const ExactPreview = lazy(() => import('../components/ExactPreview'));

export default function Editor() {
  const { id } = useParams();
  const [query] = useSearchParams();
  const preview = query.get('view') === 'preview';
  const read = useWebsiteRead<Draft>(
    '/content/' + id + (preview ? '/preview' : ''),
  );
  return (
    <Feedback read={read}>
      {read.data && (
        <Editing
          key={id + ':' + preview}
          initial={read.data}
          previewOnly={preview}
          historyInitially={query.get('history') === '1'}
        />
      )}
    </Feedback>
  );
}

function Editing({
  initial,
  previewOnly,
  historyInitially,
}: {
  initial: Draft;
  previewOnly: boolean;
  historyInitially: boolean;
}) {
  const { session } = useAccount();
  const owner = session.role === 'owner';
  const grant = session.access?.website;
  const kind = initial.head.kind;
  const canPreview = access(owner, grant, 'preview', kind);
  const confirm = useConfirmation();
  const [snapshot, setSnapshot] = useState(initial);
  const [form, setForm] = useState<EditorValue>({
    name: initial.head.name,
    body: initial.selected.body,
  });
  const dirty =
    JSON.stringify(form) !==
    JSON.stringify({ name: snapshot.head.name, body: snapshot.selected.body });
  const [tab, setTab] = useState<'edit' | 'preview'>(
    previewOnly ? 'preview' : 'edit',
  );
  const [showHistory, setHistory] = useState(historyInitially);
  const [before, setBefore] = useState<number>();
  const [earlier, setEarlier] = useState<Revision>();
  const history = useWebsiteRead<{ items: Revision[]; next: number | null }>(
    showHistory
      ? '/content/' +
          initial.head._id +
          '/history' +
          (before ? '?before=' + before : '')
      : '',
  );
  const historical = useWebsiteRead<Draft>(
    earlier
      ? '/content/' +
          initial.head._id +
          (canPreview ? '/preview' : '') +
          '?at=' +
          earlier.revision
      : '',
  );
  const media = useWebsiteRead<MediaChoice[]>('/editor/media');
  const [message, setMessage] = useState('');
  const [issues, setIssues] = useState<ReturnType<typeof problem>>();
  const [conflict, setConflict] = useState<Draft>();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState('');
  const lock = useRef(false);
  const [comparePending, setComparePending] = useState(false);
  const pendingRequest = useRef<{ signature: string; id: string } | null>(null);
  const life = useRef(true);
  const formRef = useRef<HTMLFormElement>(null);
  const canEdit =
    !previewOnly &&
    snapshot.head.status !== 'archived' &&
    access(owner, grant, 'edit', kind);
  const check = useCallback(() => dirty || busy, [dirty, busy]);
  useAccountGuard(check);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useEffect(() => {
    if (busy && blocker.state === 'blocked') blocker.reset();
  }, [blocker, busy]);
  useEffect(() => {
    life.current = true;
    return () => {
      life.current = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy, dirty]);
  const edit = (next: EditorValue) => {
    setForm(next);
    setSaved('');
    setIssues(undefined);
    setMessage('');
  };
  const contentPath = '/content/' + snapshot.head._id;
  function rebase(result: Draft, preserve: boolean) {
    setSnapshot(result);
    if (!preserve)
      setForm({ name: result.head.name, body: result.selected.body });
    setConflict(undefined);
    setIssues(undefined);
    setMessage('');
    setSaved('');
    pendingRequest.current = null;
  }

  async function loadConflict() {
    setComparePending(true);
    try {
      const latest = await readWebsite<Draft>(contentPath);
      if (life.current) setConflict(latest);
    } catch (error) {
      if (life.current)
        setMessage(
          error instanceof Error
            ? error.message
            : 'Could not read the newer draft.',
        );
    } finally {
      if (life.current) setComparePending(false);
    }
  }
  async function change(
    action: 'save' | 'discard' | 'restore' | 'unpublish' | 'archive',
    from?: number,
  ) {
    if (lock.current) return;
    const { head } = snapshot;
    const command = {
      action,
      id: head._id,
      revision: head.revision,
      ...(action === 'save' && form),
      ...(from && { from }),
    };
    const signature = JSON.stringify(command);
    if (pendingRequest.current?.signature !== signature)
      pendingRequest.current = { signature, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setSaved('');
    setMessage('');
    setIssues(undefined);
    try {
      const receipt = await websiteCommand(command, pendingRequest.current.id);
      if (!life.current) return;
      if (action === 'save' && receipt.revision !== undefined) {
        const now = new Date().toISOString();
        const next = {
          ...snapshot,
          head: {
            ...head,
            name: form.name,
            revision: receipt.revision,
            updatedAt: now,
            status: 'draft' as const,
          },
          selected: {
            revision: receipt.revision,
            body: form.body,
            createdAt: now,
          },
        };
        rebase(next, false);
        setSaved('Draft saved · ' + showDate(now));
      } else {
        rebase(await readWebsite<Draft>(contentPath), false);
        setSaved(
          action === 'restore'
            ? 'Previous revision restored as a new draft.'
            : 'Changes saved.',
        );
      }
      setEarlier(undefined);
      history.retry();
    } catch (error) {
      if (!life.current) return;
      const details = problem(error);
      setIssues(details);
      setMessage(
        details?.message ??
          (error instanceof Error
            ? error.message
            : 'The draft could not be saved.'),
      );
      if (details?.code === 'STALE_REVISION') void loadConflict();
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[role="alert"]')?.focus(),
      );
    } finally {
      lock.current = false;
      if (life.current) setBusy(false);
    }
  }

  const route = routeFor(kind, snapshot.head.slug);
  const protectedPage =
    route === '/' ||
    route === '/about' ||
    route === '/work' ||
    route === '/packages' ||
    route === '/enquiry' ||
    route === '/stories' ||
    route === null;
  const published = snapshot.publishedRevision !== null;
  const label =
    snapshot.head.status === 'archived'
      ? 'Archived'
      : snapshot.head.status === 'unpublished'
        ? 'Unpublished'
        : snapshot.head.revision === snapshot.publishedRevision
          ? localSnapshotLabel()
          : 'Draft';
  return (
    <>
      {blocker.state === 'blocked' && !busy && (
        <Dialog
          title="Discard unsaved changes?"
          onClose={() => blocker.reset()}
        >
          <p>Your edits in this view will be lost.</p>
          <div className="cms-row">
            <button className="btn" onClick={() => blocker.reset()}>
              Keep editing
            </button>
            <Primary onClick={() => blocker.proceed()}>
              Discard and leave
            </Primary>
          </div>
        </Dialog>
      )}
      <PageTitle
        title={
          previewOnly ? 'Preview · ' + snapshot.head.name : snapshot.head.name
        }
        detail={`${names[kind]} · ${route ?? 'Website shell'} · ${label}`}
      />
      <div className="cms-row">
        <Link className="btn" to="/website">
          Website overview
        </Link>
        {previewOnly ? (
          <Link className="btn" to={'/website/editor/' + initial.head._id}>
            Open editor
          </Link>
        ) : (
          <>
            {canPreview && (
              <div
                role="group"
                aria-label="Editor view"
                className="cms-segmented"
              >
                <button
                  className="btn"
                  type="button"
                  aria-pressed={tab === 'edit'}
                  onClick={() => setTab('edit')}
                >
                  Edit
                </button>
                <button
                  className="btn"
                  type="button"
                  aria-pressed={tab === 'preview'}
                  onClick={() => setTab('preview')}
                >
                  Preview
                </button>
              </div>
            )}
            <button
              className="btn"
              aria-expanded={showHistory}
              onClick={() => setHistory(!showHistory)}
            >
              History
            </button>
          </>
        )}
      </div>
      {media.error && <Feedback read={media} />}
      {showHistory && (
        <section className="cms-panel cms-stack">
          <h2 className="cms-subhead">Revision history</h2>
          <Feedback read={history}>
            {history.data?.items.map((rev) => (
              <div className="cms-row" key={rev.revision}>
                <span>
                  Revision {rev.revision} · {showDate(rev.createdAt)}
                  {rev.restoredFrom && ' · Restored from ' + rev.restoredFrom}
                </span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setEarlier(rev)}
                >
                  View revision {rev.revision}
                </button>
                {owner && (
                  <button
                    className="btn"
                    type="button"
                    disabled={busy || dirty}
                    onClick={() =>
                      confirm({
                        ...discardConfirmation,
                        title: 'Restore revision ' + rev.revision + '?',
                        confirmLabel: 'Restore revision',
                        description: 'This creates a new draft revision.',
                        onConfirm: () => void change('restore', rev.revision),
                      })
                    }
                  >
                    Restore revision {rev.revision}
                  </button>
                )}
              </div>
            ))}
          </Feedback>
          {history.data?.next && (
            <button
              className="btn cms-self"
              type="button"
              onClick={() => setBefore(history.data?.next ?? undefined)}
            >
              Older revisions
            </button>
          )}
          {earlier && (
            <Feedback read={historical}>
              {historical.data && (
                <div className="cms-stack">
                  <strong>Revision {earlier.revision}</strong>
                  <p>
                    {historical.data.selected.body.heading ||
                      historical.data.selected.body.title}
                  </p>
                  {canPreview && (
                    <Preview
                      body={historical.data.selected.body}
                      media={media.data ?? []}
                    />
                  )}
                </div>
              )}
            </Feedback>
          )}
        </section>
      )}
      <form
        ref={formRef}
        className="cms-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (
            canEdit &&
            dirty &&
            !conflict &&
            issues?.code !== 'STALE_REVISION'
          )
            void change('save');
        }}
      >
        {message && (
          <div className="cms-alert" role="alert" tabIndex={-1}>
            <p>{message}</p>
            {issues?.issues?.map(({ path, message }, index) => (
              <p key={index}>
                {path
                  .filter((key) => key !== 'command' && key !== 'body')
                  .join(' › ')}{' '}
                · {message}
              </p>
            ))}
            {issues?.code === 'STALE_REVISION' && !conflict && (
              <button
                type="button"
                className="btn"
                disabled={comparePending}
                onClick={() => void loadConflict()}
              >
                Load current revision
              </button>
            )}
          </div>
        )}
        {conflict && (
          <section className="cms-panel cms-stack">
            <h2 className="cms-subhead">Compare conflicting drafts</h2>
            <p>Your changes are still in this editor.</p>
            <div className="cms-columns">
              {[
                {
                  label: 'Current server revision ' + conflict.head.revision,
                  body: conflict.selected.body,
                },
                { label: 'Your unsaved edits', body: form.body },
              ].map(({ label, body }) => (
                <div className="cms-stack" key={label}>
                  <strong>{label}</strong>
                  <p>{body.heading || body.title}</p>
                  <p>{body.description}</p>
                  <ul>
                    {body.sections.map((section) => (
                      <li key={section.key}>
                        {('heading' in section && section.heading) ||
                          section.type}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="cms-row">
              <button
                type="button"
                className="btn"
                onClick={() =>
                  confirm({
                    ...discardConfirmation,
                    onConfirm: () => rebase(conflict, false),
                  })
                }
              >
                Use server draft
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => rebase(conflict, true)}
              >
                Keep my edits for review
              </button>
            </div>
          </section>
        )}
        <div
          className={[
            'cms-editor',
            'cms-view-' + tab,
            canPreview && 'cms-editor-preview',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {!previewOnly && (
            <fieldset
              className="cms-edit-fields cms-panel"
              disabled={!canEdit || busy}
            >
              <EditorForm
                value={form}
                set={edit}
                kind={kind}
                media={media.data ?? []}
                seo={access(owner, grant, 'seo', kind)}
                owner={owner}
              />
            </fieldset>
          )}
          {canPreview && (
            <div className="cms-editor-side">
              {exactPath(kind, snapshot.head.slug) && localSiteOrigin() ? (
                <Suspense
                  fallback={<p role="status">Opening website preview…</p>}
                >
                  <ExactPreview
                    origin={localSiteOrigin()!}
                    snapshot={snapshot}
                    body={form.body}
                    media={media.data ?? []}
                  />
                </Suspense>
              ) : (
                <Preview body={form.body} media={media.data ?? []} />
              )}
            </div>
          )}
        </div>
        {!previewOnly && (
          <div className="cms-savebar">
            <span role="status">
              {busy
                ? 'Saving…'
                : saved ||
                  (dirty
                    ? 'Unsaved changes'
                    : 'Revision ' + snapshot.head.revision)}
            </span>
            <div className="cms-row">
              {canEdit && (
                <>
                  <button
                    type="button"
                    className="btn"
                    disabled={busy || !dirty}
                    onClick={() =>
                      confirm({
                        ...discardConfirmation,
                        onConfirm: () => rebase(snapshot, false),
                      })
                    }
                  >
                    Discard changes
                  </button>
                  <Primary
                    type="submit"
                    disabled={
                      busy ||
                      !dirty ||
                      !!conflict ||
                      issues?.code === 'STALE_REVISION'
                    }
                  >
                    Save Draft
                  </Primary>
                </>
              )}
              {owner &&
                !protectedPage &&
                snapshot.head.status !== 'archived' &&
                !dirty && (
                  <button
                    className="btn"
                    type="button"
                    disabled={
                      busy ||
                      (published && snapshot.head.status === 'unpublished')
                    }
                    onClick={() => {
                      const action = published ? 'unpublish' : 'archive';
                      confirm({
                        ...discardConfirmation,
                        confirmLabel: published
                          ? 'Mark for unpublishing'
                          : 'Archive',
                        title: published
                          ? 'Prepare content removal?'
                          : 'Archive this content?',
                        description: published
                          ? 'Select its removal in Review Changes. The current local release stays active until verified.'
                          : 'Earlier revisions remain in history.',
                        onConfirm: () => void change(action),
                      });
                    }}
                  >
                    {published ? 'Mark for unpublishing' : 'Archive'}
                  </button>
                )}
            </div>
          </div>
        )}
      </form>
    </>
  );
}
