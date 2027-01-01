import { useState } from 'react';
import {
  Link,
  NavLink,
  Route,
  Routes,
  useParams,
  useNavigate,
} from 'react-router-dom';
import { useAccount } from '../auth/account';
import {
  useConfirmation,
  discardConfirmation,
} from '../../app/providers/confirmation';
import { Feedback, PageTitle, Primary } from '../website/components/Shell';
import { Text } from '../website/components/Fields';
import {
  useMedia,
  mediaCommand,
  imageUrl,
  formatBytes,
  type Sample,
  type Detail,
  type Album,
} from './api';
import { UploadQueue } from './UploadQueue';
import CropEditor from './CropEditor';
import './media-library.css';

const views = {
  all: 'All Media',
  recent: 'Recently Uploaded',
  unused: 'Unused Media',
  archived: 'Archived Media',
};
const date = (value: string) => new Date(value).toLocaleDateString();
type Grid = { items: Sample[]; next: string | null };
export default function MediaLibrary() {
  return (
    <div className="editorial-library cms-stack">
      <Routes>
        <Route index element={<Library />} />
        <Route path="collections" element={<Library collections />} />
        <Route path=":id" element={<PhotographPage />} />
      </Routes>
    </div>
  );
}
function Library({ collections = false }: { collections?: boolean }) {
  const { session } = useAccount();
  const owner = session.role === 'owner',
    grant = session.access?.['editorial-media'];
  const [view, setView] = useState<keyof typeof views>('all');
  const [mode, setMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [filter, collection] = useState('');
  const [order, setOrder] = useState('newest');
  const [cursor, setCursor] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [assign, setAssign] = useState('');
  const [upload, setUpload] = useState(false);
  const [stats, setStats] = useState(false);
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const params = new URLSearchParams({ view, sort: order, q: term });
  if (filter) params.set('collection', filter);
  if (cursor.length) params.set('after', cursor.at(-1)!);
  const read = useMedia<Grid>(collections ? '' : '/photos?' + params);
  const albums = useMedia<Album[]>('/collections');
  const storage = useMedia<{
    originalBytes: number;
    optimizedBytes: number;
    maxBytes: number;
    maxPixels: number;
  }>(stats ? '/storage' : '');
  function reset() {
    setCursor([]);
    setSelected([]);
  }
  async function bulk(action: 'add' | 'remove' | 'archive') {
    if (working) return;
    setWorking(true);
    setMessage('');
    try {
      await mediaCommand('/bulk', {
        ids: selected,
        action,
        ...(assign && { collection: assign }),
      });
      setSelected([]);
      read.retry();
      setMessage(
        action === 'archive'
          ? 'Selected photographs archived.'
          : 'Collection membership updated.',
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not update these photographs.',
      );
    } finally {
      setWorking(false);
    }
  }
  return (
    <>
      <PageTitle
        title={collections ? 'Media Collections' : 'Media Library'}
        detail="Editorial photographs for Website Management"
      />
      <div className="cms-row">
        <NavLink className="btn" end to="/website/media-library">
          Photographs
        </NavLink>
        <NavLink className="btn" to="/website/media-library/collections">
          Collections
        </NavLink>
        <Link className="btn" to="/website">
          Website Overview
        </Link>
        {!collections && (owner || grant?.upload) && (
          <Primary type="button" onClick={() => setUpload(!upload)}>
            {upload ? 'Close uploads' : 'Upload photographs'}
          </Primary>
        )}
        {!collections && (
          <button
            type="button"
            className="btn"
            aria-expanded={stats}
            onClick={() => setStats(!stats)}
          >
            Storage usage
          </button>
        )}
      </div>
      {upload && !collections && (
        <div className="cms-panel">
          <UploadQueue onUploaded={() => read.retry()} />
        </div>
      )}
      {stats && !collections && (
        <Feedback read={storage}>
          {storage.data && (
            <p className="cms-panel">
              Originals {formatBytes(storage.data.originalBytes)} · Optimized
              files {formatBytes(storage.data.optimizedBytes)} · Maximum{' '}
              {formatBytes(storage.data.maxBytes)} per upload
            </p>
          )}
        </Feedback>
      )}
      {collections ? (
        <Albums read={albums} editable={Boolean(owner || grant?.collections)} />
      ) : (
        <>
          <div className="cms-row" aria-label="Media views">
            {Object.entries(views).map(([id, label]) => (
              <button
                type="button"
                className="btn"
                key={id}
                aria-pressed={id === view}
                onClick={() => {
                  setView(id as keyof typeof views);
                  reset();
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <form
            className="editorial-toolbar"
            onSubmit={(event) => {
              event.preventDefault();
              setTerm(search.trim());
              reset();
            }}
          >
            <Text
              label="Search photographs"
              value={search}
              max={100}
              onChange={setSearch}
            />
            <button className="btn" type="submit">
              Search
            </button>
            <label className="cms-field">
              Collection
              <select
                className="field"
                value={filter}
                onChange={(event) => {
                  collection(event.target.value);
                  reset();
                }}
              >
                <option value="">All collections</option>
                {albums.data
                  ?.filter(({ archived }) => !archived)
                  .map(({ _id, title }) => (
                    <option key={_id} value={_id}>
                      {title}
                    </option>
                  ))}
              </select>
            </label>
            <label className="cms-field">
              Sort
              <select
                className="field"
                value={order}
                onChange={(event) => {
                  setOrder(event.target.value);
                  reset();
                }}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
            <div className="cms-segmented" role="group" aria-label="Display">
              {(['grid', 'list'] as const).map((value) => (
                <button
                  key={value}
                  className="btn"
                  type="button"
                  aria-pressed={value === mode}
                  onClick={() => setMode(value)}
                >
                  {value === 'grid' ? 'Grid' : 'List'}
                </button>
              ))}
            </div>
          </form>
          {selected.length > 0 && (
            <div
              className="cms-row cms-panel"
              aria-label="Selected photographs"
            >
              <strong>{selected.length} selected</strong>
              {(owner || grant?.collections) && (
                <>
                  <label className="cms-field">
                    Assign collection
                    <select
                      className="field"
                      value={assign}
                      onChange={(event) => setAssign(event.target.value)}
                    >
                      <option value="">Choose collection</option>
                      {albums.data
                        ?.filter(({ archived }) => !archived)
                        .map(({ _id, title }) => (
                          <option key={_id} value={_id}>
                            {title}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button
                    className="btn"
                    type="button"
                    disabled={!assign || working}
                    onClick={() => void bulk('add')}
                  >
                    Add to collection
                  </button>
                  <button
                    className="btn"
                    type="button"
                    disabled={!assign || working}
                    onClick={() => void bulk('remove')}
                  >
                    Remove from collection
                  </button>
                </>
              )}
              {owner && view !== 'archived' && (
                <button
                  className="btn"
                  type="button"
                  disabled={working}
                  onClick={() => void bulk('archive')}
                >
                  Archive selected
                </button>
              )}
              <button
                className="btn"
                type="button"
                onClick={() => setSelected([])}
              >
                Clear selection
              </button>
            </div>
          )}
          {message && <p role="status">{message}</p>}
          <Feedback read={read}>
            {read.data && (
              <>
                {read.data.items.length === 0 && (
                  <section className="cms-panel">
                    <h2 className="cms-subhead">No photographs here</h2>
                    <p className="text-muted">
                      {term || filter
                        ? 'Try another search or collection.'
                        : 'Photographs will appear here after upload.'}
                    </p>
                  </section>
                )}
                <ul className={'editorial-results editorial-' + mode}>
                  {read.data.items.map((item) => (
                    <li className="editorial-card" key={item.id}>
                      <Link
                        to={'/website/media-library/' + item.id}
                        className="editorial-card-link"
                        aria-label={'Open ' + item.title}
                      >
                        {item.version ? (
                          <img
                            loading="lazy"
                            decoding="async"
                            src={imageUrl(item.version.thumbnail)}
                            alt={item.alt}
                          />
                        ) : (
                          <span aria-hidden="true" />
                        )}
                      </Link>
                      <div className="editorial-card-text">
                        <strong>{item.title}</strong>
                        {item.version && (
                          <p className="text-sm text-muted">
                            {item.version.width} × {item.version.height} ·{' '}
                            {formatBytes(item.version.originalBytes)}
                          </p>
                        )}
                        {mode === 'list' && (
                          <p className="text-sm text-muted">
                            {item.filename} · {date(item.createdAt)} ·{' '}
                            {item.status === 'active'
                              ? item.version?.published
                                ? 'Verified locally'
                                : 'Ready · Draft'
                              : item.status}
                          </p>
                        )}
                      </div>
                      {(owner || grant?.collections) && (
                        <label className="editorial-select">
                          <input
                            type="checkbox"
                            aria-label={'Select ' + item.title}
                            checked={selected.includes(item.id)}
                            onChange={(event) => {
                              setSelected(
                                event.target.checked
                                  ? [...selected, item.id].slice(0, 50)
                                  : selected.filter((id) => id !== item.id),
                              );
                            }}
                          />
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
                {(cursor.length > 0 || read.data.next) && (
                  <div className="cms-row">
                    <button
                      className="btn"
                      type="button"
                      disabled={!cursor.length}
                      onClick={() => setCursor(cursor.slice(0, -1))}
                    >
                      Previous
                    </button>
                    <button
                      className="btn"
                      type="button"
                      disabled={!read.data.next}
                      onClick={() =>
                        read.data?.next &&
                        setCursor([...cursor, read.data.next])
                      }
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </Feedback>
        </>
      )}
    </>
  );
}
function Albums({
  read,
  editable,
}: {
  read: ReturnType<typeof useMedia<Album[]>>;
  editable: boolean;
}) {
  const [draft, setDraft] = useState<
    Omit<Album, '_id' | 'revision'> & { _id?: string; revision?: number }
  >();
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const photographs = useMedia<Grid>(
    draft?.title ? '/photos?limit=12&q=' + encodeURIComponent(term) : '',
  );
  return (
    <>
      <div className="cms-row">
        {editable && (
          <Primary
            type="button"
            onClick={() =>
              setDraft({
                title: '',
                description: '',
                cover: null,
                order: 0,
                archived: false,
              })
            }
          >
            New collection
          </Primary>
        )}
      </div>
      <Feedback read={read}>
        {read.data && (
          <section className="cms-panel">
            <ul className="cms-simple-list">
              {read.data.map((item) => (
                <li key={item._id}>
                  <div>
                    <strong>
                      {item.title}
                      {item.archived ? ' · Archived' : ''}
                    </strong>
                    <p>{item.description}</p>
                  </div>
                  {editable && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setDraft(item)}
                    >
                      Edit {item.title}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {!read.data.length && <p>No collections yet.</p>}
          </section>
        )}
      </Feedback>
      {draft && (
        <form
          className="cms-panel cms-stack"
          onSubmit={async (event) => {
            event.preventDefault();
            if (working) return;
            setError('');
            setWorking(true);
            const { _id, revision, ...data } = draft;
            try {
              await mediaCommand('/collections', { id: _id, revision, data });
              setDraft(undefined);
              read.retry();
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : 'Could not save the collection.',
              );
            } finally {
              setWorking(false);
            }
          }}
        >
          <h2 className="cms-subhead">
            {draft._id ? 'Edit collection' : 'Create collection'}
          </h2>
          {error && <p role="alert">{error}</p>}
          <Text
            label="Collection name"
            value={draft.title}
            required
            max={100}
            onChange={(title) => setDraft({ ...draft, title })}
          />
          <Text
            label="Collection description"
            value={draft.description}
            max={300}
            multiline
            onChange={(description) => setDraft({ ...draft, description })}
          />
          <div className="cms-row">
            <Text
              label="Find cover photograph"
              value={search}
              onChange={setSearch}
            />
            <button
              type="button"
              className="btn"
              onClick={() => setTerm(search)}
            >
              Find photo
            </button>
          </div>
          <label className="cms-field">
            Cover image
            <select
              className="field"
              value={draft.cover ?? ''}
              onChange={(event) =>
                setDraft({ ...draft, cover: event.target.value || null })
              }
            >
              <option value="">No cover photo</option>
              {draft.cover &&
                !photographs.data?.items.find(
                  ({ id }) => id === draft.cover,
                ) && <option value={draft.cover}>Current cover</option>}
              {photographs.data?.items.map(({ id, title }) => (
                <option value={id} key={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label className="cms-field">
            Collection order
            <input
              type="number"
              className="field"
              min="0"
              max="10000"
              value={draft.order}
              onChange={(event) =>
                setDraft({ ...draft, order: Number(event.target.value) })
              }
            />
          </label>
          {draft._id && (
            <label>
              <input
                type="checkbox"
                checked={draft.archived}
                onChange={(event) =>
                  setDraft({ ...draft, archived: event.target.checked })
                }
              />{' '}
              Archived
            </label>
          )}
          <div className="cms-row">
            <Primary type="submit" disabled={working}>
              Save collection
            </Primary>
            <button
              type="button"
              className="btn"
              onClick={() => setDraft(undefined)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </>
  );
}
function PhotographPage() {
  const { id } = useParams();
  const read = useMedia<Detail>('/photos/' + id);
  return (
    <>
      <Link className="btn cms-self" to="/website/media-library">
        Back to Media Library
      </Link>
      <Feedback read={read}>
        {read.data && (
          <Photograph
            key={id + ':' + read.data.photo.revision}
            detail={read.data}
            reload={read.retry}
          />
        )}
      </Feedback>
    </>
  );
}
function Photograph({
  detail,
  reload,
}: {
  detail: Detail;
  reload: () => void;
}) {
  const { photo, versions, usage } = detail;
  const { session } = useAccount();
  const owner = session.role === 'owner',
    grant = session.access?.['editorial-media'];
  const confirm = useConfirmation(),
    navigate = useNavigate();
  const [selected, setVersion] = useState(photo.current);
  const [view, setView] = useState<'details' | 'crop' | 'replace'>('details');
  const [metadata, setMetadata] = useState({
    title: photo.title,
    alt: photo.alt,
    caption: photo.caption,
    credit: photo.credit ?? '',
    decorative: photo.decorative,
  });
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const version = versions.find(({ id }) => id === selected);
  const active = photo.status === 'active';
  const preview =
    version && imageUrl(version.preview.replace('/source', '/composition'));
  async function update(action: string, fields: object = {}) {
    if (busy) return;
    setBusy(true);
    setNote('');
    try {
      await mediaCommand('/photos/' + photo._id + '/change', {
        action,
        revision: photo.revision,
        ...fields,
      });
      reload();
    } catch (error) {
      setNote(
        error instanceof Error
          ? error.message
          : 'Could not save the photograph.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        title={photo.title}
        detail={
          photo.status === 'withdrawn'
            ? 'Public access withdrawn'
            : photo.status === 'archived'
              ? 'Archived photograph'
              : 'Editorial photograph'
        }
      />
      {note && (
        <p role="alert" className="cms-alert">
          {note}
        </p>
      )}
      <div className="cms-row">
        <button
          className="btn"
          aria-pressed={view === 'details'}
          type="button"
          onClick={() => setView('details')}
        >
          Details
        </button>
        {active && (owner || grant?.crop) && (
          <button
            className="btn"
            aria-pressed={view === 'crop'}
            type="button"
            onClick={() => setView('crop')}
          >
            Crop
          </button>
        )}
        {active && (owner || grant?.replace) && (
          <button
            className="btn"
            aria-pressed={view === 'replace'}
            type="button"
            onClick={() => setView('replace')}
          >
            Replace
          </button>
        )}
        {owner && photo.status !== 'withdrawn' && (
          <>
            <button
              className="btn"
              type="button"
              disabled={busy}
              onClick={() => void update(active ? 'archive' : 'restore')}
            >
              {active ? 'Archive photograph' : 'Restore photograph'}
            </button>
            <button
              className="btn"
              type="button"
              disabled={busy}
              onClick={() =>
                confirm({
                  ...discardConfirmation,
                  title: 'Withdraw public access?',
                  description:
                    'Public delivery stops for all versions of this photograph. Historical references stay in the audit history.',
                  confirmLabel: 'Withdraw public access',
                  onConfirm: () => update('withdraw'),
                })
              }
            >
              Withdraw public access
            </button>
          </>
        )}
      </div>
      {view === 'crop' && version && (
        <CropEditor
          key={version.id}
          media={photo._id}
          revision={photo.revision}
          version={version}
          onSaved={() => {
            navigate('/website/media-library/' + photo._id);
            reload();
          }}
        />
      )}
      {view === 'replace' && (
        <UploadQueue
          replace={{ id: photo._id, revision: photo.revision }}
          onUploaded={() => reload()}
        />
      )}
      {view === 'details' && (
        <div className="editorial-detail-grid">
          <div className="cms-stack">
            {preview && photo.status !== 'withdrawn' && (
              <img
                className="editorial-detail-image"
                src={preview}
                alt={photo.alt}
              />
            )}
            {version && (
              <p>
                {version.width} × {version.height} ·{' '}
                {formatBytes(version.originalBytes)} original ·{' '}
                {version.published ? 'Verified locally' : 'Ready · Draft'}
              </p>
            )}
            <section className="cms-panel cms-stack">
              <h2 className="cms-subhead">Versions</h2>
              <label className="cms-field">
                Photograph version
                <select
                  className="field"
                  value={selected}
                  onChange={(event) => setVersion(event.target.value)}
                >
                  {versions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label === 'crop'
                        ? item.composition.slot + ' crop'
                        : 'Original upload'}{' '}
                      · {date(item.createdAt)}
                      {item.id === photo.current ? ' · Current' : ''}
                    </option>
                  ))}
                </select>
              </label>
              {owner &&
                active &&
                version?.label === 'upload' &&
                selected !== photo.current && (
                  <button
                    className="btn cms-self"
                    type="button"
                    onClick={() =>
                      void update('restore-version', { version: selected })
                    }
                  >
                    Restore this version
                  </button>
                )}
            </section>
          </div>
          <div className="cms-stack">
            <form
              className="cms-panel cms-stack"
              onSubmit={(event) => {
                event.preventDefault();
                void update('metadata', { data: metadata });
              }}
            >
              <h2 className="cms-subhead">Image details</h2>
              <fieldset
                className="cms-stack"
                disabled={
                  busy ||
                  photo.status === 'withdrawn' ||
                  !(owner || grant?.metadata)
                }
              >
                <Text
                  label="Image title"
                  value={metadata.title}
                  max={120}
                  required
                  onChange={(title) => setMetadata({ ...metadata, title })}
                />
                <Text
                  label="Alternative text"
                  value={metadata.alt}
                  max={220}
                  onChange={(alt) => setMetadata({ ...metadata, alt })}
                />
                <p className="text-sm text-muted">
                  Describe what the image contributes to the page.
                </p>
                <Text
                  label="Caption"
                  value={metadata.caption}
                  max={300}
                  onChange={(caption) => setMetadata({ ...metadata, caption })}
                />
                <Text
                  label="Photographer credit"
                  value={metadata.credit}
                  max={120}
                  onChange={(credit) => setMetadata({ ...metadata, credit })}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={metadata.decorative}
                    onChange={(event) =>
                      setMetadata({
                        ...metadata,
                        decorative: event.target.checked,
                      })
                    }
                  />{' '}
                  Decorative image
                </label>
                <Primary type="submit">Save image details</Primary>
              </fieldset>
            </form>
            <section className="cms-panel cms-stack">
              <h2 className="cms-subhead">Website usage</h2>
              <p>
                {usage.revisionCount} saved revisions · {usage.releaseCount}{' '}
                release entries
              </p>
              <ul className="cms-simple-list">
                {usage.latestDrafts.map(({ contentId, revision }) => (
                  <li key={contentId + revision}>
                    <Link to={'/website/editor/' + contentId}>
                      Content revision {revision}
                    </Link>
                  </li>
                ))}
                {usage.latestReleases.map(({ contentId, path, releaseId }) => (
                  <li key={releaseId + contentId}>
                    {path ?? 'Website shell'} ·{' '}
                    {releaseId === usage.activeRelease
                      ? 'Active local release'
                      : 'Release history'}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
