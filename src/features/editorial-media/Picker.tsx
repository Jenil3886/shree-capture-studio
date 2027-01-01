import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccount } from '../auth/account';
import type { Media } from '../website/model';
import { Text } from '../website/components/Fields';
import { Feedback } from '../website/components/Shell';
import {
  imageUrl,
  useMedia,
  type Selection,
  type Album,
  type Version,
} from './api';
import { UploadQueue } from './UploadQueue';
import './media-library.css';

export default function Picker({
  onSelect,
  onClose,
}: {
  onSelect: (value: Media) => void;
  onClose: () => void;
}) {
  const { session } = useAccount();
  const canUpload =
    session.role === 'owner' ||
    session.access?.['editorial-media']?.upload === true;
  const canManage =
    session.role === 'owner' ||
    session.access?.['editorial-media']?.scope === 'all';
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [collection, setCollection] = useState('');
  const [cursor, setCursor] = useState<string[]>([]);
  const [upload, setUpload] = useState(false);
  const [chosen, choose] = useState<Selection>();
  const albums = useMedia<Album[]>('/collections?picker=1');
  const params = new URLSearchParams({ q, limit: '12' });
  if (collection) params.set('collection', collection);
  if (cursor.length) params.set('after', cursor.at(-1)!);
  const catalogue = useMedia<{ items: Selection[]; next: string | null }>(
    '/catalogue?' + params,
  );
  const versions = useMedia<Version[]>(
    chosen ? '/catalogue/' + chosen.id + '/versions' : '',
  );
  const select = (source: Selection, version: Version) => {
    onSelect({
      source: 'editorial',
      id: version.id,
      alt: source.decorative ? '' : source.alt,
      caption: source.caption || undefined,
      decorative: source.decorative || undefined,
      slot:
        version.composition.slot === 'original'
          ? undefined
          : version.composition.slot,
    });
    onClose();
  };
  return (
    <section
      className="editorial-picker cms-stack"
      aria-label="Media Library picker"
    >
      <div className="cms-row">
        <strong>Choose a photograph</strong>
        <button type="button" className="btn" onClick={onClose}>
          Close picker
        </button>
        {canUpload && (
          <button
            type="button"
            className="btn"
            onClick={() => setUpload(!upload)}
          >
            {upload ? 'Close uploads' : 'Upload new photograph'}
          </button>
        )}
      </div>
      {upload && <UploadQueue onUploaded={() => catalogue.retry()} />}
      <div className="cms-row">
        <Text
          label="Search Media Library"
          value={query}
          max={100}
          onChange={setQuery}
        />
        <button
          type="button"
          className="btn"
          onClick={() => {
            setCursor([]);
            setQ(query.trim());
          }}
        >
          Find images
        </button>
        <label className="cms-field">
          Image collection
          <select
            className="field"
            value={collection}
            onChange={(event) => {
              setCursor([]);
              setCollection(event.target.value);
            }}
          >
            <option value="">All collections</option>
            {albums.data?.map(({ _id, title }) => (
              <option value={_id} key={_id}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Feedback read={catalogue}>
        {catalogue.data && (
          <>
            {!catalogue.data.items.length && <p>No matching photographs.</p>}
            <ul className="editorial-results editorial-grid editorial-picker-grid">
              {catalogue.data.items.map((item) => (
                <li className="editorial-card" key={item.id}>
                  <button
                    className="editorial-pick-image"
                    type="button"
                    aria-pressed={chosen?.id === item.id}
                    onClick={() => choose(item)}
                  >
                    {item.version && (
                      <img
                        loading="lazy"
                        src={imageUrl(item.version.thumbnail)}
                        alt=""
                      />
                    )}
                    <span>{item.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            {(cursor.length > 0 || catalogue.data.next) && (
              <div className="cms-row">
                <button
                  type="button"
                  className="btn"
                  disabled={!cursor.length}
                  onClick={() => setCursor(cursor.slice(0, -1))}
                >
                  Previous images
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!catalogue.data.next}
                  onClick={() =>
                    catalogue.data?.next &&
                    setCursor([...cursor, catalogue.data.next])
                  }
                >
                  Next images
                </button>
              </div>
            )}
          </>
        )}
      </Feedback>
      {chosen && (
        <div className="cms-stack cms-panel">
          <strong>{chosen.title}</strong>
          {chosen.version && (
            <img
              className="editorial-picker-preview"
              src={imageUrl(
                chosen.version.thumbnail.replace('/thumb', '/composition'),
              )}
              alt={chosen.alt}
            />
          )}
          <div className="cms-row">
            {chosen.version && (
              <button
                type="button"
                className="btn primary"
                onClick={() => select(chosen, chosen.version!)}
              >
                Use photograph
              </button>
            )}
            {canManage && (
              <Link
                className="btn"
                target="_blank"
                rel="noopener"
                to={'/website/media-library/' + chosen.id}
              >
                Open crop editor in a new tab
              </Link>
            )}
          </div>
          <Feedback read={versions}>
            {versions.data
              ?.filter(({ id }) => id !== chosen.version?.id)
              .map((version) => (
                <button
                  className="btn cms-self"
                  type="button"
                  key={version.id}
                  onClick={() => select(chosen, version)}
                >
                  Use{' '}
                  {version.label === 'crop'
                    ? version.composition.slot + ' crop'
                    : 'previous original'}
                </button>
              ))}
          </Feedback>
        </div>
      )}
    </section>
  );
}
