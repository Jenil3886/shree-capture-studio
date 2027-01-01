import { localSnapshotLabel, hasLocalPublisher } from '../localSite';
import { Publication } from './Publication';
import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useConfirmation,
  discardConfirmation,
} from '../../../app/providers/confirmation';
import { useWebsiteRead, readWebsite, websiteCommand, problem } from '../api';
import { localSiteOrigin, verifyLocalSite } from '../localSite';
import { Feedback, PageTitle, Primary } from '../components/Shell';
import { Status } from '../components/Fields';
import {
  showDate,
  type Body,
  type Draft,
  type Overview,
  type Release,
  type Row,
  type Receipt,
} from '../model';

function images(section: Body['sections'][number]) {
  return 'media' in section
    ? section.media
    : 'people' in section
      ? section.people.map(({ image }) => image)
      : [];
}
function reviewChanges(before: Body | undefined, after: Body) {
  const old = new Map(
    before?.sections.map((section) => [section.key, section]) ?? [],
  );
  const next = new Map(after.sections.map((section) => [section.key, section]));
  const list: string[] = [];
  for (const field of [
    'title',
    'heading',
    'description',
    'seo',
    'enquiryCopy',
    'copyright',
  ] as const)
    if (JSON.stringify(before?.[field]) !== JSON.stringify(after[field]))
      list.push(
        {
          title: 'Page title',
          heading: 'Page heading',
          description: 'Introduction',
          seo: 'SEO metadata',
          enquiryCopy: 'Enquiry copy',
          copyright: 'Copyright',
        }[field] + ' changed',
      );
  for (const [key, section] of next) {
    const previous = old.get(key);
    if (!previous) {
      list.push('Added section · ' + key);
      continue;
    }
    if (JSON.stringify(previous) === JSON.stringify(section)) continue;
    if (previous.visible !== section.visible)
      list.push('Visibility changed · ' + key);
    if (previous.order !== section.order)
      list.push('Position changed · ' + key);
    if (JSON.stringify(images(previous)) !== JSON.stringify(images(section)))
      list.push('Images changed · ' + key);
    if (
      JSON.stringify('links' in previous ? previous.links : []) !==
      JSON.stringify('links' in section ? section.links : [])
    )
      list.push('Links changed · ' + key);
    list.push('Section content updated · ' + key);
  }
  for (const key of old.keys())
    if (!next.has(key)) list.push('Removed section · ' + key);
  return list;
}

export default function Review() {
  const [params, setParams] = useSearchParams();
  const selectedRelease = params.get('release');
  const overview = useWebsiteRead<Overview>('/editor/overview');
  const [filter, setFilter] = useState('changed');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [cursor, setCursor] = useState<string[]>([]);
  const rows = useWebsiteRead<{ items: Row[]; next: string | null }>(
    '/editor/list?state=' +
      filter +
      (term ? '&q=' + encodeURIComponent(term) : '') +
      (cursor.length ? '&after=' + cursor.at(-1) : ''),
  );
  const [selected, setSelected] = useState<Record<string, Row>>({});
  const [inspect, setInspect] = useState<Row>();
  const details = useWebsiteRead<Draft>(
    inspect ? '/content/' + inspect._id : '',
  );
  const releases = useWebsiteRead<{
    release: Release;
    items: { id: string; path: string | null; revision: number; body: Body }[];
    next: string | null;
  }>(selectedRelease ? '/releases/' + selectedRelease : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Receipt>();
  const pending = useRef<{ key: string; signature: string } | undefined>(
    undefined,
  );
  const locked = useRef(false);
  const confirm = useConfirmation();
  const site = localSiteOrigin();
  const localSimulation = overview.data?.localSimulation === true;
  const durable = localSimulation && hasLocalPublisher();
  function showReceipt(result: Receipt) {
    setReceipt(result);
    setParams({ release: result.id });
    overview.retry();
    releases.retry();
    rows.retry();
    if (result.status === 'activated-local') setSelected({});
  }
  async function run(command: object) {
    const signature = JSON.stringify(command);
    if (pending.current?.signature !== signature)
      pending.current = { signature, key: crypto.randomUUID() };
    const result = await websiteCommand(command, pending.current.key);
    showReceipt(result);
    return result;
  }
  async function action(command: object, verify?: string) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      if (verify && site) {
        showReceipt(await verifyLocalSite(verify));
      } else if (verify) {
        const artifact = await readWebsite<{ artifact: string }>(
          '/releases/' + verify + '/local-artifact',
        );
        await run({
          action: 'activate-local',
          release: verify,
          artifact: artifact.artifact,
        });
      } else await run(command);
    } catch (error) {
      const details = problem(error);
      setError(
        (error instanceof Error ? error.message : 'Try again.') +
          (details?.route ? ' ' + details.route : '') +
          (details?.contentId
            ? ' Select the affected content to review its details.'
            : ''),
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const selection = Object.values(selected);
  const include = selection
    .filter(({ status }) => status === 'draft')
    .map(({ _id, revision }) => ({ id: _id, revision }));
  const remove = selection
    .filter(({ status }) => status === 'unpublished')
    .map(({ _id, revision }) => ({ id: _id, revision }));
  function prepareRelease() {
    const command = { action: 'prepare', include, remove };
    if (localSimulation) return void action(command);
    confirm({
      ...discardConfirmation,
      title: 'Approve this release snapshot?',
      description: 'This saves the selected revisions for release review. The public website will stay as it is.',
      confirmLabel: 'Approve snapshot',
      danger: false,
      onConfirm: () => void action(command),
    });
  }
  const release = releases.data?.release;
  const state =
    (release && receipt?.id === release._id
      ? receipt.status
      : release?.status) ?? '';
  return (
    <>
      <PageTitle
        title="Review Changes"
        detail={localSimulation
          ? 'Prepare and verify a local release.'
          : 'Review and approve a release snapshot. Automated publishing is disabled.'}
      />
      <Link className="btn cms-self" to="/website/seo/validation">
        Check SEO and URLs
      </Link>
      {localSimulation && site && (
        <a
          className="btn cms-self"
          href={site}
          target="_blank"
          rel="noreferrer"
        >
          Open generated website
        </a>
      )}
      {durable && (
        <Publication
          selected={selectedRelease}
          prepared={release?.status === 'prepared'}
          open={(release) => setParams({ release })}
          refresh={() => {
            setReceipt(undefined);
            overview.retry();
            releases.retry();
            rows.retry();
            setSelected({});
          }}
        />
      )}
      {error && (
        <p role="alert" className="cms-alert">
          {error}
        </p>
      )}
      <div className="cms-overview-grid">
        <section className="cms-panel cms-stack">
          <h2 className="cms-subhead">Select revisions</h2>
          <form
            className="cms-row"
            onSubmit={(event) => {
              event.preventDefault();
              setTerm(search.trim());
              setCursor([]);
            }}
          >
            <label className="cms-field">
              <span>Search revisions</span>
              <input
                className="field"
                maxLength={100}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <button type="submit" className="btn">
              Find revisions
            </button>
          </form>
          <label className="cms-field">
            <span>Changes</span>
            <select
              className="field"
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value);
                setCursor([]);
              }}
            >
              <option value="changed">Draft changes</option>
              <option value="unpublished">Pending removals</option>
            </select>
          </label>
          <Feedback read={rows}>
            {rows.data?.items.length === 0 && (
              <p className="text-muted">No changes in this view.</p>
            )}
            {rows.data?.items
              .filter(
                (row) => filter === 'changed' || row.publishedRevision !== null,
              )
              .map((row) => (
                <div className="cms-review-row" key={row._id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={Boolean(selected[row._id])}
                      onChange={(event) =>
                        setSelected((old) => {
                          const copy = { ...old };
                          if (event.target.checked) copy[row._id] = row;
                          else delete copy[row._id];
                          return copy;
                        })
                      }
                    />{' '}
                    {row.name}
                  </label>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setInspect(row)}
                  >
                    Compare
                  </button>
                </div>
              ))}
            {(cursor.length > 0 || rows.data?.next) && (
              <div className="cms-row">
                <button
                  className="btn"
                  disabled={!cursor.length}
                  onClick={() => setCursor(cursor.slice(0, -1))}
                >
                  Previous
                </button>
                <button
                  className="btn"
                  disabled={!rows.data?.next}
                  onClick={() => {
                    if (rows.data?.next) setCursor([...cursor, rows.data.next]);
                  }}
                >
                  Next
                </button>
              </div>
            )}
          </Feedback>
          <div className="cms-row">
            <span role="status">{selection.length} selected</span>
            <Primary
              disabled={
                !selection.length || busy || !(overview.data?.canPrepareRelease ?? localSimulation)
              }
              onClick={prepareRelease}
            >
              {busy ? 'Working…' : localSimulation ? 'Prepare Local Release' : 'Prepare Release'}
            </Primary>
            {selection.length > 0 && (
              <button
                className="btn"
                type="button"
                onClick={() => setSelected({})}
              >
                Clear selection
              </button>
            )}
          </div>
        </section>
        <section className="cms-panel cms-stack">
          <h2 className="cms-subhead">Release history</h2>
          <Feedback read={overview}>
            <p>
              {overview.data?.activeRelease
                ? (durable
                    ? 'Snapshot selected · '
                    : 'Last verified locally · ') +
                  showDate(
                    overview.data.activeRelease.activatedAt ??
                      overview.data.activeRelease.createdAt,
                  )
                : localSimulation ? 'No verified local release.' : 'No public CMS release is active.'}
            </p>
            {overview.data?.releases.map((item) => (
              <button
                className="btn cms-release-row"
                aria-pressed={item._id === selectedRelease}
                key={item._id}
                onClick={() => setParams({ release: item._id })}
              >
                <span>
                  {item.status === 'activated-local'
                    ? localSnapshotLabel()
                    : item.status === 'failed'
                      ? 'Verification failed'
                      : 'Prepared release'}
                </span>
                <span>{showDate(item.createdAt)}</span>
              </button>
            ))}
          </Feedback>
        </section>
      </div>
      {inspect && (
        <section className="cms-panel cms-stack">
          <h2 className="cms-subhead">{inspect.name} · Revision comparison</h2>
          <Feedback read={details}>
            {details.data && (
              <>
                {(!details.data.selected.body.seo ||
                  !details.data.selected.body.heading) &&
                  inspect.path && (
                    <p className="cms-alert">
                      Add a heading and SEO metadata before local verification.
                    </p>
                  )}
                <div className="cms-columns">
                  <div>
                    <strong>Verified version</strong>
                    <p>
                      {details.data.published?.body.heading ||
                        details.data.published?.body.title ||
                        'No verified version'}
                    </p>
                    <p>{details.data.published?.body.description}</p>
                  </div>
                  <div>
                    <strong>Saved draft</strong>
                    <p>
                      {details.data.selected.body.heading ||
                        details.data.selected.body.title}
                    </p>
                    <p>{details.data.selected.body.description}</p>
                  </div>
                </div>
                <ul className="cms-simple-list">
                  {reviewChanges(
                    details.data.published?.body,
                    details.data.selected.body,
                  ).map((change, i) => (
                    <li key={i}>{change}</li>
                  ))}
                </ul>
                <Link
                  className="btn cms-self"
                  to={'/website/editor/' + inspect._id}
                >
                  Open draft
                </Link>
              </>
            )}
          </Feedback>
        </section>
      )}
      {selectedRelease && (
        <section className="cms-panel cms-stack">
          <h2 className="cms-subhead">Local release details</h2>
          <Feedback read={releases}>
            {release && (
              <>
                <div className="cms-row">
                  <Status>
                    {state === 'prepared'
                      ? 'Prepared release'
                      : state === 'activated-local'
                        ? localSnapshotLabel()
                        : 'Verification failed'}
                  </Status>
                  <span>
                    {release.routeCount} routes · {release.contentCount} content
                    items
                  </span>
                </div>
                {release.previous && (
                  <button
                    className="btn cms-self"
                    onClick={() => setParams({ release: release.previous! })}
                  >
                    View previous local release
                  </button>
                )}
                {release.failure && (
                  <p role="status">
                    {release.failure === 'outdated-release'
                      ? 'Content changed after preparation. Prepare a fresh release.'
                      : 'The local artifact could not be verified. The previous release remains active.'}
                  </p>
                )}
                <ul className="cms-simple-list">
                  {releases.data?.items.map(({ id, path, revision, body }) => (
                    <li key={id}>
                      <span>
                        {body.title} · {path ?? 'Website shell'}
                      </span>
                      <span>Revision {revision}</span>
                    </li>
                  ))}
                </ul>
                {state === 'prepared' && localSimulation && !durable && (
                  <Primary
                    disabled={busy || !overview.data?.localSimulation}
                    onClick={() => void action({}, release._id)}
                  >
                    Verify Locally
                  </Primary>
                )}
                {localSimulation && state === 'activated-local' &&
                  release._id !== overview.data?.activeRelease?._id && (
                    <button
                      className="btn cms-self"
                      type="button"
                      disabled={busy || !overview.data?.localSimulation}
                      onClick={() =>
                        confirm({
                          ...discardConfirmation,
                          title: 'Prepare local rollback?',
                          description:
                            'Verification is required before this release becomes the active local snapshot.',
                          confirmLabel: 'Prepare rollback',
                          danger: false,
                          onConfirm: () =>
                            void action({
                              action: 'prepare-rollback',
                              release: release._id,
                            }),
                        })
                      }
                    >
                      Prepare rollback
                    </button>
                  )}
              </>
            )}
          </Feedback>
        </section>
      )}
    </>
  );
}
