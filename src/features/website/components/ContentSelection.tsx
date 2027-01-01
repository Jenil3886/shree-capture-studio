import { useState } from 'react';
import { useWebsiteRead } from '../api';
import { names, type Kind, type Row } from '../model';
import { Order } from './Fields';

export function ContentSelection({
  allowed,
  value,
  onChange,
}: {
  allowed: Kind[];
  value?: string[];
  onChange: (ids: string[]) => void;
}) {
  const [kind, selectKind] = useState(allowed[0]);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [after, setAfter] = useState<string>();
  const [labels, setLabels] = useState<Record<string, string>>({});
  const ids = value ?? [];
  const params = new URLSearchParams({ kind, q, limit: '10' });
  if (after) params.set('after', after);
  const choices = useWebsiteRead<{ items: Row[]; next?: string }>(
    '/editor/list?' + params,
  );
  const title = (id: string) =>
    labels[id] ??
    choices.data?.items.find((row) => row._id === id)?.name ??
    'Selected content';
  return (
    <fieldset className="cms-fieldset cms-stack">
      <legend>Related website content</legend>
      <div className="cms-row">
        {allowed.length > 1 && (
          <label className="cms-field">
            Content type
            <select
              className="field"
              value={kind}
              onChange={(event) => {
                selectKind(event.target.value as Kind);
                setAfter(undefined);
              }}
            >
              {allowed.map((option) => (
                <option key={option} value={option}>
                  {names[option]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="cms-field">
          Search related content
          <input
            className="field"
            value={search}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <button
          className="btn"
          type="button"
          onClick={() => {
            setAfter(undefined);
            setQ(search.trim());
          }}
        >
          Find content
        </button>
      </div>
      {choices.error && <p role="status">{choices.error}</p>}
      {choices.loading && <p role="status">Loading content…</p>}
      {choices.data?.items
        .filter(({ status }) => status === 'draft')
        .map((row) => (
          <button
            type="button"
            key={row._id}
            className="btn cms-self"
            disabled={ids.includes(row._id) || ids.length >= 24}
            onClick={() => {
              setLabels({ ...labels, [row._id]: row.name });
              onChange([...ids, row._id]);
            }}
          >
            Add {row.name}
          </button>
        ))}
      {(after || choices.data?.next) && (
        <div className="cms-row">
          {after && (
            <button
              type="button"
              className="btn"
              onClick={() => setAfter(undefined)}
            >
              First results
            </button>
          )}
          {choices.data?.next && (
            <button
              type="button"
              className="btn"
              onClick={() => setAfter(choices.data?.next)}
            >
              More results
            </button>
          )}
        </div>
      )}
      <ol className="cms-simple-list">
        {ids.map((id, index) => (
          <li key={id}>
            <span>{title(id)}</span>
            <Order
              index={index}
              length={ids.length}
              label={title(id)}
              move={(from, to) => {
                const next = [...ids];
                next.splice(to, 0, next.splice(from, 1)[0]);
                onChange(next);
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => onChange(ids.filter((item) => item !== id))}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
    </fieldset>
  );
}
