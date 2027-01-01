import { localSnapshotLabel } from '../localSite';
import { Link } from 'react-router-dom';
import { useAccount } from '../../auth/account';
import { useWebsiteRead } from '../api';
import { Feedback, PageTitle } from '../components/Shell';
import { Status } from '../components/Fields';
import { names, showDate, type Kind, type Overview as Summary } from '../model';

export default function Overview() {
  const { session } = useAccount();
  const owner = session.role === 'owner';
  const read = useWebsiteRead<Summary>('/editor/overview');
  const { data } = read;
  const count = Object.values(data?.counts ?? {}).reduce(
    (sum, value) => sum + value,
    0,
  );
  const action = (kind: Kind, label: string) => {
    const target = data?.system.find((row) => row.kind === kind);
    return (
      <Link
        className="btn"
        key={kind}
        to={
          target
            ? '/website/editor/' + target._id
            : '/website/pages?kind=' + kind
        }
      >
        {label}
      </Link>
    );
  };
  return (
    <>
      <PageTitle
        title="Website Overview"
        detail="Manage structured content and verify releases locally."
      />
      <Feedback read={read}>
        {data && (
          <>
            <div className="cms-overview-grid">
              <section className="cms-panel cms-stack">
                <h2 className="cms-subhead">Website status</h2>
                <p>
                  {count
                    ? 'CMS configured for accessible content.'
                    : 'No managed content yet.'}
                </p>
                <dl className="cms-metrics">
                  <div>
                    <dt>Managed pages</dt>
                    <dd>{data.managedPages ?? count}</dd>
                  </div>
                  <div>
                    <dt>Draft changes</dt>
                    <dd>{data.counts.changed ?? 0}</dd>
                  </div>
                  <div>
                    <dt>Unpublished</dt>
                    <dd>{data.counts.unpublished ?? 0}</dd>
                  </div>
                </dl>
                <p className="text-muted">Hosted publishing unavailable</p>
                {Boolean(data.issues?.length) && (
                  <div className="cms-stack">
                    <strong>Recent drafts that need attention</strong>
                    <ul className="cms-simple-list">
                      {data.issues?.map(({ id, name }) => (
                        <li key={id}>
                          <Link to={'/website/editor/' + id}>{name}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {owner && (
                  <Link className="btn cms-self" to="/website/import">
                    Review source content
                  </Link>
                )}
              </section>
              <section className="cms-panel cms-stack">
                <h2 className="cms-subhead">Local release</h2>
                {data.activeRelease ? (
                  <>
                    <Status>{localSnapshotLabel()}</Status>
                    <p>
                      {data.activeRelease.routeCount} routes ·{' '}
                      {showDate(
                        data.activeRelease.activatedAt ??
                          data.activeRelease.createdAt,
                      )}
                    </p>
                  </>
                ) : (
                  <p>No locally verified release.</p>
                )}
                {owner && (
                  <Link className="btn cms-self" to="/website/review">
                    Review Changes
                  </Link>
                )}
                {data.releases.find(({ status }) => status === 'failed') && (
                  <p className="text-muted">
                    Release history includes a failed verification.
                  </p>
                )}
              </section>
            </div>
            {owner && (
              <section className="cms-panel cms-stack">
                <h2 className="cms-subhead">Quick actions</h2>
                <div className="cms-row">
                  {action('home', 'Edit Homepage')}
                  {action('about', 'Edit About Us')}
                  {action('enquiry', 'Edit Contact Page')}
                  <Link className="btn" to="/website/portfolio">
                    Manage Portfolio
                  </Link>
                  {action('navigation', 'Manage Navigation')}
                  {action('footer', 'Manage Footer')}
                  {data.system.some(({ kind }) => kind === 'home') && (
                    <Link
                      className="btn"
                      to={
                        '/website/editor/' +
                        data.system.find(({ kind }) => kind === 'home')?._id +
                        '?view=preview'
                      }
                    >
                      Preview Homepage
                    </Link>
                  )}
                </div>
              </section>
            )}
            <section className="cms-panel cms-stack">
              <h2 className="cms-subhead">Recently modified</h2>
              {data.recent.length ? (
                <ul className="cms-simple-list">
                  {data.recent.map((row) => (
                    <li key={row._id}>
                      <Link to={'/website/editor/' + row._id}>{row.name}</Link>
                      <span className="text-muted">
                        {names[row.kind]} · {showDate(row.updatedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">
                  Drafts will appear here after they are created.
                </p>
              )}
            </section>
            {owner && data.releases.length > 0 && (
              <section className="cms-panel cms-stack">
                <h2 className="cms-subhead">Publishing history</h2>
                <ul className="cms-simple-list">
                  {data.releases.slice(0, 5).map((release) => (
                    <li key={release._id}>
                      <Link to={'/website/review?release=' + release._id}>
                        {release.status === 'activated-local'
                          ? localSnapshotLabel()
                          : release.status === 'failed'
                            ? 'Verification failed'
                            : 'Prepared release'}
                      </Link>
                      <span>{showDate(release.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </Feedback>
    </>
  );
}
