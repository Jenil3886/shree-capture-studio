import { lazy, Suspense } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { useAccount } from '../../auth/account';
import { hasNativeAccess } from '../../iam/accessRoles';
import { Feedback, PageTitle } from '../components/Shell';
import ContentList, { headings } from './ContentList';
import Overview from './Overview';
import type { Area } from '../model';
import '../website.css';

const MediaLibrary = lazy(() => import('../../editorial-media/MediaLibrary'));
const Seo = lazy(() => import('./Seo'));
const Editor = lazy(() => import('./Editor'));
const Review = lazy(() => import('./Review'));
const ImportReview = lazy(() => import('./ImportReview'));
const areas = Object.keys(headings) as Area[];
export default function Website() {
  const { session } = useAccount();
  const owner = session.role === 'owner';
  const media =
    owner || hasNativeAccess(session.access, '/website/media-library');
  const overview = owner || session.access?.website?.scope === 'all';
  const visible = areas.filter(
    (area) => owner || hasNativeAccess(session.access, '/website/' + area),
  );
  return (
    <div className="cms-root">
      <nav className="cms-nav" aria-label="Website management">
        {overview && (
          <NavLink to="/website" end>
            Overview
          </NavLink>
        )}
        {owner && <NavLink to="/website/seo">SEO Settings</NavLink>}
        {media && <NavLink to="/website/media-library">Media Library</NavLink>}
        {visible.map((area) => (
          <NavLink key={area} to={'/website/' + area}>
            {headings[area]}
          </NavLink>
        ))}
      </nav>
      <Suspense
        fallback={<Feedback read={{ loading: true, retry: () => {} }} />}
      >
        <Routes>
          <Route index element={overview ? <Overview /> : <MediaLibrary />} />
          {media && <Route path="media-library/*" element={<MediaLibrary />} />}
          {visible.map((area) => (
            <Route
              key={area}
              path={area}
              element={<ContentList key={area} area={area} />}
            />
          ))}
          {(owner || session.access?.website?.drafts) && (
            <Route path="editor/:id" element={<Editor />} />
          )}
          {owner && (
            <>
              <Route path="seo/*" element={<Seo />} />
              <Route path="review" element={<Review />} />
              <Route path="import" element={<ImportReview />} />
            </>
          )}
          <Route
            path="*"
            element={
              <PageTitle
                title="Website page unavailable"
                detail="This screen may require a different permission."
              />
            }
          />
        </Routes>
      </Suspense>
    </div>
  );
}
