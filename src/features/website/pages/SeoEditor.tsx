import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiUrl, requestJson } from '../../../services/http/request';
import { useWebsiteRead, websiteCommand, problem } from '../api';
import { MediaField, Text } from '../components/Fields';
import { Feedback, Primary } from '../components/Shell';
import { routeFor, type Body, type Draft, type MediaChoice } from '../model';
import { localSiteOrigin } from '../localSite';

type Metadata = NonNullable<Body['seo']>;
const origin = 'https://shreecapture.onrender.com';
export default function SeoEditor() {
  const { id, section } = useParams();
  const read = useWebsiteRead<Draft>('/content/' + id);
  return (
    <Feedback read={read}>
      {read.data && (
        <Edit
          initial={read.data}
          section={section ?? 'pages'}
          key={id}
          reload={read.retry}
        />
      )}
    </Feedback>
  );
}
function Edit({
  initial,
  section,
  reload,
}: {
  initial: Draft;
  section: string;
  reload: () => void;
}) {
  const { head, selected, published } = initial;
  const body = selected.body;
  const [seo, set] = useState<Metadata>(
    body.seo ?? { title: body.title, description: body.description ?? '' },
  );
  const [mobile, resize] = useState(false);
  const [social, show] = useState(section === 'social');
  const [saving, busy] = useState(false);
  const [status, notice] = useState('');
  const [revision, advance] = useState(head.revision);
  const [conflict, stale] = useState(false);
  const [confirm, retire] = useState(false);
  const [removed, mark] = useState(false);
  const [verified, verify] = useState('');
  const media = useWebsiteRead<MediaChoice[]>('/editor/media');
  const business = useWebsiteRead<{ socialImage?: string; name?: string }>(
    '/seo/business',
  );
  const [query, search] = useState(seo.title);
  useEffect(() => {
    const timer = setTimeout(() => search(seo.title), 450);
    return () => clearTimeout(timer);
  }, [seo.title]);
  const matches = useWebsiteRead<{
    items: { id: string; title: string; description: string }[];
  }>('/seo?q=' + encodeURIComponent(query.slice(0, 160)));
  const path = routeFor(head.kind, seo.routeSlug ?? head.slug) ?? '';
  const image = seo.image;
  const photo =
    image?.source === 'editorial'
      ? apiUrl('/workspace/editorial-media/preview/' + image.id + '/thumb')
      : image
        ? media.data?.find(
            (m) => m.id === image.id && m.source === image.source,
          )?.url
        : business.data?.socialImage;
  const source = photo?.startsWith('/images/')
    ? (localSiteOrigin() ?? '') + photo
    : photo;
  const movable =
    initial.fixedUrl === false &&
    ['service', 'story', 'gallery'].includes(head.kind);
  function patch(value: Partial<Metadata>) {
    set({ ...seo, ...value });
    notice('Unsaved changes');
  }
  async function save(removing = false) {
    busy(true);
    notice('Saving…');
    try {
      const target = { id: head._id, revision };
      const result = await websiteCommand(
        removing
          ? { action: 'unpublish', ...target }
          : {
              action: 'save',
              ...target,
              name: head.name,
              body: { ...body, seo },
            },
        crypto.randomUUID(),
      );
      advance(result.revision ?? revision + 1);
      mark(removing);
      notice(
        removing
          ? 'Removal queued for review.'
          : 'Draft saved. Review changes to publish.',
      );
    } catch (error) {
      stale(problem(error)?.code === 'STALE_REVISION');
      notice(
        problem(error)?.message ?? 'Could not save. Your edits are still here.',
      );
    } finally {
      busy(false);
    }
  }
  async function check() {
    try {
      const result = await requestJson<{
        title: string;
        description: string;
        canonical: string;
        socialTitle: string;
        image: string;
        robots: string;
      }>(
        '/workspace/website-local/metadata/' + head._id,
        {},
        { checkSession: true },
      );
      verify(
        [
          result.title,
          result.description,
          result.socialTitle,
          result.image,
          result.canonical,
          result.robots,
        ].join(' · '),
      );
    } catch {
      verify(
        'Generated metadata is unavailable. Verify a local release first.',
      );
    }
  }
  return (
    <section className="cms-panel cms-stack seo-editor">
      <Link to={'/website/seo/' + section}>← SEO Settings</Link>
      <h2>Page SEO</h2>
      <strong>{head.name}</strong>
      <fieldset className="cms-stack" disabled={saving || removed}>
        <Text
          label="SEO title"
          max={100}
          value={seo.title}
          onChange={(title) => patch({ title })}
        />
        <small>
          {seo.title.length} characters · Lead with the most important
          information.
        </small>
        {matches.data?.items.some(
          (r) =>
            r.id !== head._id &&
            r.title.toLowerCase() === seo.title.toLowerCase(),
        ) && <p role="status">Another page uses this title.</p>}
        <Text
          label="Meta description"
          multiline
          max={320}
          value={seo.description}
          onChange={(description) => patch({ description })}
        />
        <small>
          {seo.description.length} characters · Summarize what visitors will
          find.
        </small>
        <p>Production canonical · {origin + path}</p>
        <label>
          <input
            type="checkbox"
            checked={!seo.noindex}
            onChange={(e) => patch({ noindex: !e.target.checked })}
          />{' '}
          Allow search indexing in production
        </label>
        <div className="cms-row">
          <button
            className="btn"
            aria-pressed={!social}
            onClick={() => show(false)}
          >
            Search preview
          </button>
          <button
            className="btn"
            aria-pressed={social}
            onClick={() => show(true)}
          >
            Social Sharing
          </button>
          <button className="btn" onClick={() => resize(!mobile)}>
            {mobile ? 'Desktop' : 'Mobile'} preview
          </button>
        </div>
        {social && (
          <>
            <Text
              label="Social sharing title"
              value={seo.socialTitle}
              onChange={(v) => patch({ socialTitle: v || undefined })}
            />
            <Text
              label="Social sharing description"
              multiline
              max={500}
              value={seo.socialDescription}
              onChange={(v) => patch({ socialDescription: v || undefined })}
            />
            <MediaField
              label="Social sharing image"
              value={image}
              choices={media.data ?? []}
              onChange={(image) => patch({ image })}
            />
            <button
              className="btn cms-self"
              onClick={() =>
                patch({
                  image: undefined,
                  socialTitle: undefined,
                  socialDescription: undefined,
                })
              }
            >
              Restore sharing defaults
            </button>
          </>
        )}
        <h3>{social ? 'Social card' : 'Illustrative Google search preview'}</h3>
        <div className="seo-card" style={{ maxWidth: mobile ? 360 : 720 }}>
          {social && source && <img src={source} alt={image?.alt ?? ''} />}
          <small>
            {business.data?.name ?? 'Shree Capture'} · {origin.slice(8) + path}
          </small>
          <div>{(social && seo.socialTitle) || seo.title}</div>
          <p>{(social && seo.socialDescription) || seo.description}</p>
        </div>
        <small>
          Search engines and social platforms may show different text or cached
          images.
        </small>
        <button
          className="btn cms-self"
          onClick={() =>
            patch({
              title: (body.heading ?? body.title).slice(0, 100),
              description: (
                body.description ??
                body.seo?.description ??
                ''
              ).slice(0, 320),
            })
          }
        >
          Restore page defaults
        </button>
        <details open={section === 'urls'}>
          <summary>URL &amp; Redirects</summary>
          <p>Published URL · {published?.path ?? 'Unpublished'}</p>
          {movable ? (
            <>
              <Text
                label="Page URL slug"
                max={80}
                value={seo.routeSlug ?? head.slug}
                onChange={(routeSlug) => patch({ routeSlug })}
              />
              <small>
                Use lowercase letters, digits and hyphens. Publication
                permanently redirects the old path. Earlier paths stay reserved.
              </small>
            </>
          ) : (
            <p>This page uses a fixed URL.</p>
          )}
          {published && movable && (
            <>
              <p>
                Remove links to this page before retirement. Once activated, its
                URL will return 410.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={confirm}
                  onChange={(e) => retire(e.target.checked)}
                />{' '}
                Confirm permanent retirement
              </label>
              <button
                disabled={!confirm}
                className="btn"
                onClick={() => void save(true)}
              >
                Queue retirement
              </button>
            </>
          )}
        </details>
        <Primary
          disabled={conflict || !seo.title.trim() || !seo.description.trim()}
          onClick={() => void save()}
        >
          Save Draft
        </Primary>
      </fieldset>
      <p role="status">{status}</p>
      {conflict && (
        <button className="btn" onClick={reload}>
          Discard local edits and reload latest
        </button>
      )}
      {localSiteOrigin() && published && (
        <>
          <button className="btn cms-self" onClick={() => void check()}>
            Check active HTML
          </button>
          <p role="status">{verified}</p>
        </>
      )}
      <Link to="/website/review">Review Changes</Link>
    </section>
  );
}
