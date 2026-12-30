import {
  hasSessionStorageScope,
  legacyDraftNotice,
  sessionScope,
} from '../features/auth/privateSession';
import ConfirmationProvider from './providers/ConfirmationProvider';
import { UpdateStudio } from './pwa';
import PasswordConfirmation from '../components/forms/PasswordConfirmation';
import { useState } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Layout from './layouts/Layout';
import { studioRequest } from '../services/http/api';
import { useOwnerSession } from '../features/auth/useOwnerSession';
import { customHome } from '../features/iam/accessRoles';
import {
  RequestAccessLink,
  SetAccessPassword,
} from '../features/auth/pages/PasswordAccess';
import {
  SessionProblem,
  StudioEntry,
  ProtectedStudio,
} from './routes/StudioEntry';
import { returnPath } from './routes/workspaceNavigation';
import { StudioRouteBoundary } from './routes/RouteFeedback';
import { Media, ApplicationSettings } from './routes/workspacePages';
import { Workspace } from './routes/Workspace';

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const accessPath = location.pathname.replace(/\/$/, '');
  const standalone = [
    '/studio/setup',
    '/studio/forgot-password',
    '/studio/set-password',
    '/studio/reset-password',
    '/studio/invitations/accept',
  ].includes(accessPath);
  const { session, status, retrying, restoredAt, refresh, update } =
    useOwnerSession(!standalone || hasSessionStorageScope());
  const verified = status === 'authenticated';
  const [error, setError] = useState('');
  const [revoked, setRevoked] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  async function signOut() {
    try {
      await studioRequest('logout', {});
      setError('');
      setConfirmSignOut(false);
      update(null);
      navigate('/studio/login', { replace: true });
    } catch {
      setError('Could not sign out. Try again.');
    }
  }

  const signOutAll = () => setConfirmSignOut(true);
  const signOutDialog = confirmSignOut && session && (
    <PasswordConfirmation
      title="Sign out all devices"
      revokeSessions
      onClose={() => setConfirmSignOut(false)}
      onConfirm={async (currentPassword) => {
        await studioRequest('sessions/revoke-all', { currentPassword });
        setRevoked(true);
        setConfirmSignOut(false);
        update(null);
        navigate('/studio/login', { replace: true });
      }}
    />
  );

  if (accessPath === '/studio/setup')
    return <Navigate replace to={'/studio/login' + location.search} />;
  if (accessPath === '/studio/forgot-password')
    return <RequestAccessLink key="reset" purpose="reset" />;
  if (accessPath === '/studio/set-password')
    return <SetAccessPassword key="setup" purpose="setup" onAccess={update} />;
  if (accessPath === '/studio/reset-password')
    return <SetAccessPassword key="reset" purpose="reset" onAccess={update} />;
  if (accessPath === '/studio/invitations/accept')
    return (
      <SetAccessPassword key="invite" purpose="invite" onAccess={update} />
    );

  const signedOut = status === 'signed-out' || status === 'expired';
  const login = /^\/studio\/login\/?$/i.test(location.pathname);
  const switching = new URLSearchParams(location.search).get('switch') === '1';
  if (!signedOut && !verified && (!session || login))
    return (
      <SessionProblem status={status} retrying={retrying} retry={refresh} />
    );
  if (login && (signedOut || switching))
    return (
      <>
        {legacyDraftNotice() && <p role="status">{legacyDraftNotice()}</p>}
        {signedOut && <UpdateStudio signedOut />}
        <StudioEntry
          expired={status === 'expired'}
          required={new URLSearchParams(location.search).has('next')}
          revoked={revoked}
          onAccess={(account) => {
            setRevoked(false);
            setError('');
            update(account);
            const next = returnPath(location.search);
            navigate(
              account.role === 'custom' && next === '/dashboard'
                ? customHome(account.access)
                : next,
              { replace: true },
            );
          }}
        />
      </>
    );
  if (!session) {
    const next = new URLSearchParams({
      next: location.pathname + location.search + location.hash,
    });
    return <Navigate replace to={'/studio/login?' + next.toString()} />;
  }
  if (login) {
    const next = returnPath(location.search);
    return (
      <Navigate
        replace
        to={
          session.role === 'custom' && next === '/dashboard'
            ? customHome(session.access)
            : next
        }
      />
    );
  }
  const protectedContent =
    session.role === 'portfolio-editor' ? (
      <Layout
        session={session}
        refreshSession={refresh}
        editor={false}
        owner={false}
        onSignOut={() => void signOut()}
        onSignOutAll={() => void signOutAll()}
      >
        {error && <p role="alert">{error}</p>}
        {signOutDialog}
        <StudioRouteBoundary pathname={location.pathname}>
          <Routes>
            <Route path="/media" element={<Media />} />
            <Route path="/profile" element={<ApplicationSettings />} />
            <Route
              path="/settings/:category?"
              element={<ApplicationSettings />}
            />
            <Route path="*" element={<Navigate to="/media" replace />} />
          </Routes>
        </StudioRouteBoundary>
      </Layout>
    ) : (
      <Layout
        session={session}
        refreshSession={refresh}
        editor={session.role === 'editor'}
        owner={session.role === 'owner'}
        onSignOut={() => void signOut()}
        onSignOutAll={() => void signOutAll()}
      >
        {error && <p role="alert">{error}</p>}
        {signOutDialog}
        <Workspace
          role={session.role}
          accountEmail={session.email}
          draftOwner={session.draftOwner}
          verified={verified}
        />
      </Layout>
    );
  return (
    <ProtectedStudio
      key={sessionScope(session)}
      verified={verified}
      status={status}
      retrying={retrying}
      retry={refresh}
      restoredAt={restoredAt}
    >
      {legacyDraftNotice() && <p role="status">{legacyDraftNotice()}</p>}
      <ConfirmationProvider>{protectedContent}</ConfirmationProvider>
    </ProtectedStudio>
  );
}
