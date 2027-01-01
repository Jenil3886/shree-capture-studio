import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAccount } from '../../auth/account';
import { useWebsiteRead, websiteCommand } from '../api';
import { localSiteOrigin } from '../localSite';
import { templateDraft } from '../templateDraft';
import { Feedback, PageTitle, Primary } from '../components/Shell';
import { Status, Text } from '../components/Fields';
import {
  access,
  fixed,
  groups,
  names,
  showDate,
  states,
  type Area,
  type Kind,
  type Row,
  type State,
} from '../model';

export const headings: Record<Area, string> = {
  pages: 'Pages & Content',
  portfolio: 'Portfolio',
  services: 'Services',
  stories: 'Stories',
};
export default function ContentList({ area }: { area: Area }) {
  const { session } = useAccount();
  const owner = session.role === 'owner';
  const grant = session.access?.website;
  const allowed = groups[area].filter((kind) =>
    access(owner, grant, 'drafts', kind),
  );
  const [params, setParams] = useSearchParams();
  const kind = allowed.find((item) => item === params.get('kind'));
  const q = params.get('q') ?? '';
  const status = params.get('state') ?? '';
  const [search, setSearch] = useState(q);
  const [cursor, setCursor] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const query = new URLSearchParams({ group: area });
  if (kind) query.set('kind', kind);
  if (q) query.set('q', q);
  if (status) query.set('state', status);
  if (cursor.length) query.set('after', cursor.at(-1)!);
  const read = useWebsiteRead<{ items: Row[]; next: string | null }>(
    allowed.length ? '/editor/list?' + query : '',
  );
  const createKinds = allowed.filter((kind) =>
    access(owner, grant, 'create', kind),
  );
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setCursor([]);
    setParams(next, { replace: true });
  };
  return (
    <>
      <PageTitle
        title={headings[area]}
        detail={
          area === 'portfolio'
            ? 'Manage editorial presentation and gallery copy.'
            : undefined
        }
      />
      <div className="cms-row">
        {area === 'portfolio' &&
          (owner || session.access?.media?.scope === 'all') && (
            <Link className="btn" to="/media">
              Website Photos
            </Link>
          )}
        {createKinds.length > 0 && (
          <Primary onClick={() => setCreating(!creating)}>
            {creating ? 'Close new draft form' : 'New draft'}
          </Primary>
        )}
      </div>
      {creating && <CreateForm available={createKinds} initial={kind} />}
      <form
        className="cms-filters"
        onSubmit={(event) => {
          event.preventDefault();
          update('q', search.trim());
        }}
      >
        <Text
          label="Search website content"
          max={100}
          value={search}
          onChange={setSearch}
        />
        <button type="submit" className="btn">
          Search
        </button>
        <label className="cms-field">
          <span>Content type</span>
          <select
            className="field"
            value={kind ?? ''}
            onChange={(event) => update('kind', event.target.value)}
          >
            <option value="">All types</option>
            {allowed.map((item) => (
              <option key={item} value={item}>
                {names[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="cms-field">
          <span>Status</span>
          <select
            className="field"
            value={status}
            onChange={(event) => update('state', event.target.value)}
          >
            <option value="">All statuses</option>
            {Object.entries(states).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </form>
      {!allowed.length && (
        <p className="cms-panel">
          Your role has no access to drafts in this section.
        </p>
      )}
      <Feedback read={read}>
        {read.data && (
          <>
            {read.data.items.length === 0 ? (
              <div className="cms-panel">
                <h2 className="cms-subhead">
                  {q || status
                    ? 'No matching content'
                    : 'No drafts in this section'}
                </h2>
                <p className="text-muted">
                  {q || status
                    ? 'Try another search or clear the filters.'
                    : 'Create a draft to get started.'}
                </p>
              </div>
            ) : (
              <ul className="cms-list" aria-label={headings[area]}>
                {read.data.items.map((row) => (
                  <li className="cms-list-row" key={row._id}>
                    <div>
                      <strong>{row.name}</strong>
                      <p className="text-sm text-muted">
                        {names[row.kind]} · {row.path ?? 'Website shell'}
                      </p>
                    </div>
                    <div>
                      <Status>{states[row.editorialState as State]}</Status>
                      <p className="text-sm text-muted">
                        {showDate(row.updatedAt)}
                      </p>
                    </div>
                    <div className="cms-row">
                      <Link className="btn" to={'/website/editor/' + row._id}>
                        {access(owner, grant, 'edit', row.kind)
                          ? 'Edit'
                          : 'Open'}
                      </Link>
                      {access(owner, grant, 'preview', row.kind) && (
                        <Link
                          className="btn"
                          to={'/website/editor/' + row._id + '?view=preview'}
                        >
                          Preview
                        </Link>
                      )}
                      <Link
                        className="btn"
                        to={'/website/editor/' + row._id + '?history=1'}
                      >
                        History
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {(cursor.length > 0 || read.data.next) && (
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
                  disabled={!read.data.next}
                  onClick={() => {
                    if (read.data?.next) setCursor([...cursor, read.data.next]);
                  }}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </Feedback>
    </>
  );
}

function CreateForm({
  available,
  initial,
}: {
  available: Kind[];
  initial?: Kind;
}) {
  const navigate = useNavigate();
  const [kind, setKind] = useState<Kind>(
    initial && available.includes(initial) ? initial : available[0],
  );
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<{ key: string; signature: string }>();
  const code = fixed[kind] ?? slug;
  return (
    <form
      className="cms-panel cms-stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        setPending(true);
        setError('');
        const command = {
          action: 'create',
          kind,
          slug: code,
          name,
          body: localSiteOrigin()
            ? templateDraft(kind, name)
            : { title: name, sections: [] },
        };
        const signature = JSON.stringify(command);
        const key =
          retry?.signature === signature ? retry.key : crypto.randomUUID();
        setRetry({ key, signature });
        try {
          const result = await websiteCommand(command, key);
          navigate('/website/editor/' + result.id);
        } catch (error) {
          setError(
            error instanceof Error
              ? error.message
              : 'Could not create the draft.',
          );
        } finally {
          setPending(false);
        }
      }}
    >
      <h2 className="cms-subhead">Create a draft</h2>
      {error && (
        <p className="cms-alert" role="alert">
          {error}
        </p>
      )}
      <div className="cms-columns">
        <label className="cms-field">
          <span>Content type</span>
          <select
            className="field"
            value={kind}
            disabled={pending}
            onChange={(event) => setKind(event.target.value as Kind)}
          >
            {available.map((item) => (
              <option value={item} key={item}>
                {names[item]}
              </option>
            ))}
          </select>
        </label>
        <Text
          label="Draft name"
          max={120}
          value={name}
          onChange={setName}
          required
        />
        {fixed[kind] ? (
          <p>System identifier · {fixed[kind]}</p>
        ) : (
          <label className="cms-field">
            <span>URL slug</span>
            <input
              className="field"
              value={slug}
              required
              maxLength={80}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              onChange={(event) => setSlug(event.target.value)}
              placeholder="summer-portraits"
            />
          </label>
        )}
      </div>
      <div>
        <Primary type="submit" disabled={pending}>
          {pending ? 'Creating…' : 'Create draft'}
        </Primary>
      </div>
    </form>
  );
}
