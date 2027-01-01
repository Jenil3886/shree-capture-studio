import { useState } from 'react';
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { Feedback, PageTitle } from '../components/Shell';
import { useWebsiteRead } from '../api';
import SeoEditor from './SeoEditor';
import './seo.css';

const menu = [
  ['overview', 'SEO Overview', 'dashboard', 'Readiness and page-level issues'],
  ['pages', 'Page SEO', 'website', 'Titles, descriptions and Google previews'],
  ['social', 'Social Sharing', 'share', 'Images and social card previews'],
  [
    'local',
    'Local Business Information',
    'studio',
    'Public details and search setup',
  ],
  ['urls', 'URL & Redirects', 'history', 'Published paths and permanent moves'],
  [
    'validation',
    'SEO Validation',
    'assignment',
    'Blockers and recommendations',
  ],
] as const;
type Inventory = {
  total: number;
  blocked: number;
  eligible: number;
  matched: number;
  totals: Record<string, number>;
  items: {
    id: string;
    path: string;
    title: string;
    blockers: string[];
    suggestions: string[];
    indexable: boolean;
  }[];
  history: { from: string; to: string | null }[];
  historyCount: number;
};

export default function Seo() {
  return (
    <Routes>
      <Route path=":section/:id" element={<SeoEditor />} />
      <Route path=":section?" element={<Dashboard />} />
    </Routes>
  );
}
function Dashboard() {
  const { section = 'overview' } = useParams();
  const item = menu.find((row) => row[0] === section) ?? menu[0];
  return (
    <>
      <PageTitle title={item[1]} detail={item[3]} />
      <nav className="seo-menu" aria-label="SEO settings">
        {menu.map(([path, title, icon, detail]) => (
          <NavLink
            key={path}
            to={'/website/seo/' + path}
            className={path === section ? 'active' : ''}
          >
            <WorkspaceIcon name={icon} />
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
          </NavLink>
        ))}
      </nav>
      {section === 'local' ? (
        <Local />
      ) : (
        <InventoryList section={section} key={section} />
      )}
    </>
  );
}
function InventoryList({ section }: { section: string }) {
  const [source, setSource] = useState(section === 'urls' ? 'active' : 'draft');
  const [offset, page] = useState(0);
  const [search, setSearch] = useState('');
  const [q, find] = useState('');
  const read = useWebsiteRead<Inventory>(
    '/seo?' + new URLSearchParams({ source, offset: String(offset), q }),
  );
  const data = read.data;
  return (
    <section className="cms-panel cms-stack">
      <div className="cms-row">
        {['draft', 'active'].map((key) => (
          <button
            className={'btn ' + (key === source ? 'primary' : '')}
            key={key}
            aria-pressed={source === key}
            onClick={() => {
              setSource(key);
              page(0);
            }}
          >
            {key === 'active' ? 'Active release' : 'Drafts'}
          </button>
        ))}
      </div>
      <form
        className="cms-row"
        onSubmit={(event) => {
          event.preventDefault();
          find(search);
          page(0);
        }}
      >
        <input
          type="search"
          className="field"
          style={{ flex: '1 1 10rem' }}
          aria-label="Search pages"
          placeholder="Find a page or issue"
          maxLength={160}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn">Search</button>
      </form>
      <Feedback read={read}>
        {data && (
          <>
            <div className="seo-stats">
              {Object.entries({
                'Managed pages': data.total,
                'Pages blocked': data.blocked,
                'Sitemap candidates': data.eligible,
                ...data.totals,
              }).map(([label, count]) => (
                <div key={label}>
                  <strong>{count}</strong>
                  {label}
                </div>
              ))}
            </div>
            <p className="text-muted">
              Local checks only. Full generation validates the selected release.
              Staging stays private to search engines.
            </p>
            {section === 'urls' && (
              <div>
                <h2>URL history</h2>
                {!data.historyCount && <p>No previous moves or retirements.</p>}
                {data.history.map((h) => (
                  <p key={h.from}>
                    {h.from} → {h.to ?? 'Retired · 410'}
                  </p>
                ))}
              </div>
            )}
            {data.items.map((row) => (
              <div className="seo-row" key={row.id}>
                <div>
                  <strong>{row.title}</strong>
                  <small>
                    {row.path}
                    {!row.indexable ? ' · Noindex' : ''}
                  </small>
                  {row.blockers.map((reason) => (
                    <p role="alert" key={reason}>
                      Blocker · {reason}
                    </p>
                  ))}
                  {row.suggestions.map((reason) => (
                    <p key={reason}>Suggestion · {reason}</p>
                  ))}
                </div>
                <Link
                  className="btn"
                  aria-label={'Edit ' + row.path}
                  to={
                    '/website/seo/' +
                    (section === 'overview' || section === 'validation'
                      ? 'pages'
                      : section) +
                    '/' +
                    row.id
                  }
                >
                  Edit draft
                </Link>
              </div>
            ))}
            {!data.items.length && <p>No matching pages.</p>}
            <div className="cms-row">
              <button
                className="btn"
                disabled={!offset}
                onClick={() => page(offset - 10)}
              >
                Previous
              </button>
              <span>Page {offset / 10 + 1}</span>
              <button
                className="btn"
                disabled={
                  offset + 10 >=
                  Math.max(
                    data.matched,
                    section === 'urls' ? data.historyCount : 0,
                  )
                }
                onClick={() => page(offset + 10)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </Feedback>
    </section>
  );
}
function Local() {
  const read = useWebsiteRead<{
    name?: string;
    description?: string;
    address?: string;
    serviceLocations?: string[];
    email?: string;
    calling?: string;
    socials?: Record<string, string>;
  }>('/seo/business');
  const value = read.data;
  return (
    <section className="cms-panel cms-stack">
      <h2>Approved public details</h2>
      <Feedback read={read}>
        {value && (
          <>
            {[
              value.name,
              value.description,
              value.address,
              value.email,
              value.calling,
              ...Object.values(value.socials ?? {}),
            ]
              .filter(Boolean)
              .map((v, i) => (
                <p key={i}>{v}</p>
              ))}
          </>
        )}
      </Feedback>
      <p>
        Service area · {value?.serviceLocations?.join(', ') || 'Surat, Gujarat'}
      </p>
      <Link className="btn cms-self" to="/settings/business">
        Edit business information and visibility
      </Link>
      <h2>Search Console setup</h2>
      <p>
        Ownership unverified. After production approval, add the URL-prefix
        property https://shreecapture.onrender.com/ and configure the
        verification tag through the protected deployment settings. Verify
        ownership before submitting /sitemap.xml.
      </p>
      <p>
        Use URL Inspection to compare the selected canonical. Check Page
        Indexing for exclusions. Bing Webmaster Tools and Google Business
        Profile require separate approval.
      </p>
    </section>
  );
}
