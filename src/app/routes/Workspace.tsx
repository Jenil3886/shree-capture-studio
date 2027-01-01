import { ActiveRouteQueries } from './ActiveRouteQueries';
import { emptySettings } from '../../types/model';
import { salesPath } from '../../features/sales/sales';
import { Clients } from '../../features/clients/pages/Clients';
import { paymentReplayKey } from '../../features/auth/privateSession';
import MyShoots from '../../features/calendar/pages/MyShoots';
import { useAccount, useAccountGuard } from '../../features/auth/account';
import WorkspaceIcon from '../../components/ui/WorkspaceIcon';
import { Button } from '../../components/ui/controls/Fields';
import { lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { Missing, Panel } from '../../components/ui/ui';
import {
  readWithRetry,
  studioRequest,
  StudioRequestError,
} from '../../services/http/api';
import { StudioContext } from '../../store/store';
import {
  type Command,
  type CommandResult,
  type WorkspaceRecords,
} from '../../store/workspaceContracts';
import { customHome, hasNativeAccess } from '../../features/iam/accessRoles';
import type { LegacyEstimateDraft } from '../../store/workspaceContracts';
import type { EstimateDraft } from '../../features/estimates/estimateDraft';
import { operationsPath } from './workspaceNavigation';
import {
  screens,
  SamplePackages,
  ClientProfile,
  ApplicationSettings,
  Media,
  DeliveryPage,
  EditingDetail,
} from './workspacePages';
import { StudioRouteBoundary } from './RouteFeedback';
import { RouteLoading } from './RouteLoading';

const Website = lazy(() => import('../../features/website/pages/Website'));

// Independent screens own their authorized reads. No shared workspace is needed.
const independentContext = {
  source: 'independent',
  scope: 'independent',
  revision: 0,
  total: 0,
  data: {
    clients: [],
    bookings: [],
    leads: [],
    quotes: [],
    shoots: [],
    payments: [],
    expenses: [],
    documents: [],
    settings: emptySettings,
  } satisfies WorkspaceRecords['data'],
};

export function Workspace({
  role,
  accountEmail,
  draftOwner,
  verified,
}: {
  verified: boolean;
  role: 'owner' | 'manager' | 'editor' | 'custom';
  accountEmail: string;
  draftOwner?: string;
}) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const route = pathname.replace(/\/$/, '');
  const { session: accountSession } = useAccount();
  const customEditBlocked =
    role === 'custom' &&
    /^\/estimates\/structured\/[^/]+$/i.test(route) &&
    new URLSearchParams(search).get('edit') === '1' &&
    !accountSession.access?.estimates?.revise;
  const source =
    role === 'custom'
      ? !customEditBlocked && hasNativeAccess(accountSession.access, route)
        ? (/^\/(?:enquiries|estimates|bookings)(?:\/|$)/i.test(route) ||
          /^\/documents\/[^/]+$/i.test(route)
            ? salesPath(route, search)
            : /^\/(?:calendar|expenses|dashboard)(?:\/|$)/i.test(route) ||
                (/^\/assignments(?:\/|$)/i.test(route) &&
                  accountSession.access?.assignments?.scope === 'all') ||
                (/^\/delivery(?:\/|$)/i.test(route) &&
                  accountSession.access?.delivery?.scope === 'all')
              ? operationsPath(route, search)
              : '') || 'independent'
        : 'independent'
      : role === 'editor' || (role !== 'owner' && route.startsWith('/settings'))
        ? 'independent'
        : operationsPath(route, search) ||
          salesPath(route, search) ||
          'independent';
  const scope =
    source.startsWith('sales/estimate?') || source.startsWith('sales/bookings/')
      ? source
      : pathname;
  const packagesRoute =
    role !== 'editor' &&
    role !== 'custom' &&
    /^\/estimates\/packages\/?$/i.test(pathname);
  const clientsRoute =
    role !== 'editor' &&
    (role !== 'custom' || hasNativeAccess(accountSession.access, route)) &&
    /^\/clients(?:\/[^/]+)?\/?$/i.test(pathname);
  const recordRoute =
    pathname.startsWith('/settings') || pathname === '/profile'
      ? '/settings'
      : pathname.startsWith('/estimates/')
        ? '/estimates'
        : pathname;
  const pollEnquiries = recordRoute === '/enquiries';
  const [loaded, setRecords] = useState<
    WorkspaceRecords & { scope: string; source: string }
  >();
  const records =
    source === 'independent'
      ? independentContext
      : loaded?.scope === scope && loaded.source === source
        ? loaded
        : undefined;
  const recordsPending =
    !records &&
    [
      '/dashboard',
      '/calendar',
      '/delivery',
      '/assignments',
      '/enquiries',
      '/bookings',
      '/estimates',
      '/expenses',
    ].includes(route);
  const currentSource = useRef(source);
  useLayoutEffect(() => {
    currentSource.current = source;
  }, [source]);
  const [failedRead, setFailedRead] = useState<{
    source: string;
    message: string;
  }>();
  const loadError =
    failedRead?.source === source ? failedRead.message : undefined;
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const active = useRef(false);
  const [legacyEstimateDrafts] = useState(
    () => new Map<string, LegacyEstimateDraft>(),
  );
  const [estimateDrafts] = useState(() => new Map<string, EstimateDraft>());
  const verifiedSession = useRef(false);
  useLayoutEffect(() => {
    verifiedSession.current = verified;
    return () => {
      verifiedSession.current = false;
    };
  }, [verified]);
  useAccountGuard(
    () =>
      saving ||
      legacyEstimateDrafts.size > 0 ||
      Array.from(estimateDrafts.values()).some((draft) => draft.unsent),
  );
  const retry = useRef<{ fingerprint: string; id: string } | undefined>(
    undefined,
  );
  useEffect(() => {
    if (!verified || clientsRoute || packagesRoute || source === 'independent')
      return;
    const controller = new AbortController();
    let pending = false;
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      if (controller.signal.aborted || pending || document.hidden) return;
      pending = true;
      void readWithRetry(
        () =>
          studioRequest<WorkspaceRecords>(source, undefined, controller.signal),
        controller.signal,
      )
        .then((result) => {
          if (!controller.signal.aborted && currentSource.current === source) {
            if (!result?.data || !Number.isInteger(result.revision))
              throw new Error('Invalid workspace response');
            setRecords((previous) =>
              previous?.source !== source ||
              previous.revision <= result.revision
                ? { ...result, scope, source }
                : previous,
            );
            setFailedRead(undefined);
            if (pollEnquiries && !document.hidden)
              timer = window.setTimeout(refresh, 30_000);
          }
        })
        .catch((cause) => {
          if (controller.signal.aborted) return;
          if (cause instanceof StudioRequestError && cause.status === 401) {
            return;
          }
          if (
            cause instanceof StudioRequestError &&
            [403, 404].includes(cause.status)
          )
            setRecords(undefined);
          setFailedRead({
            source,
            message:
              cause instanceof StudioRequestError && cause.status === 403
                ? 'Permission denied. This account cannot open these settings or records.'
                : 'Could not load the workspace. Check the connection and try again.',
          });
        })
        .finally(() => {
          pending = false;
        });
    };
    // Start the active module's code alongside its context. No data prefetch.
    const page = screens.find((item) => item.path === route)?.Page;
    if (page && 'prepare' in page && typeof page.prepare === 'function')
      void page.prepare().catch(() => {
        /* Handled on mount by StudioRouteBoundary. */
      });
    queueMicrotask(refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [
    attempt,
    route,
    recordRoute,
    pollEnquiries,
    verified,
    clientsRoute,
    packagesRoute,
    source,
    scope,
  ]);

  async function run(command: Command) {
    if (
      (role === 'custom' &&
        command.type !== 'lead.create' &&
        command.type !== 'lead.followup' &&
        ![
          'quote.save',
          'quote.issue',
          'quote.accept',
          'booking.change',
          'booking.complete',
          'shoot.create',
          'shoot.reschedule',
          'shoot.crew',
          'expense.create',
          'expense.pay',
        ].includes(command.type)) ||
      source === 'independent' ||
      !verified ||
      active.current ||
      !records ||
      records.source !== source
    )
      return;
    active.current = true;
    setSaving(true);
    setError('');
    setConfirmation('');
    const fingerprint = JSON.stringify(command);
    let paymentKey: string | undefined;
    try {
      // Retain a payment replay key after a lost response, including after refresh.
      if (command.type === 'payment.record') {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(fingerprint),
        );
        const oldKey =
          'studio-payment-' +
          accountEmail +
          ':' +
          Array.from(new Uint8Array(digest), (x) =>
            x.toString(16).padStart(2, '0'),
          ).join('');
        paymentKey = await paymentReplayKey(oldKey);
        if (!verifiedSession.current) return;
      }
      const id =
        (paymentKey && sessionStorage.getItem(paymentKey)) ||
        (retry.current?.fingerprint === fingerprint
          ? retry.current.id
          : crypto.randomUUID());
      retry.current = { fingerprint, id };
      if (paymentKey) sessionStorage.setItem(paymentKey, id);
      const result = await studioRequest<
        WorkspaceRecords & { result: CommandResult }
      >('commands?response=receipt', {
        requestId: id,
        revision: records.revision,
        command,
      });
      if (
        currentSource.current === source &&
        command.type !== 'quote.save' &&
        (command.type !== 'quote.issue' || role === 'custom') &&
        command.type !== 'bill.issue' &&
        !(command.type === 'quote.accept' && !command.recordOnly)
      )
        setAttempt((n) => n + 1);
      retry.current = undefined;
      if (paymentKey) sessionStorage.removeItem(paymentKey);
      if (command.type !== 'settings.save')
        setConfirmation(
          command.type === 'payment.record'
            ? 'Payment saved. Totals updated and receipt issued.'
            : command.type === 'expense.create'
              ? 'Expense saved. Totals updated.'
              : command.type === 'quote.save'
                ? 'Estimate saved.'
                : 'Changes saved.',
        );
      return result.result;
    } catch (cause) {
      if (cause instanceof StudioRequestError && cause.status === 401) {
        return;
      }
      if (cause instanceof StudioRequestError && cause.status === 409)
        setAttempt((n) => n + 1);
      if (command.type === 'settings.save') throw cause;
      setError(
        cause instanceof TypeError
          ? 'Save could not be confirmed. Your input is still here. Retry the same save when you are online.'
          : cause instanceof Error
            ? cause.message
            : 'Could not save the changes. Please retry.',
      );
    } finally {
      active.current = false;
      setSaving(false);
    }
  }

  function renderWorkspaceRoute({ path, Page }: (typeof screens)[number]) {
    const startsReads =
      path === '/assignments' || (path === '/calendar' && role !== 'custom');
    return (
      <Route
        key={path}
        path={path}
        element={
          startsReads ? (
            <ActiveRouteQueries
              key={path}
              route={path}
              search={search}
              enabled={verified}
            >
              <Page />
            </ActiveRouteQueries>
          ) : (
            <Page />
          )
        }
      />
    );
  }

  // Clients and package routes already own their scoped reads. Keep draft maps mounted.
  if (clientsRoute || packagesRoute)
    return (
      <StudioRouteBoundary pathname={pathname}>
        <Routes>
          <Route path="/estimates/packages" element={<SamplePackages />} />
          <Route path="/clients" element={<Clients verified={verified} />} />
          <Route
            path="/clients/:id"
            element={<ClientProfile key={pathname} verified={verified} />}
          />
        </Routes>
      </StudioRouteBoundary>
    );
  if (source !== 'independent' && loadError && !records)
    return (
      <Panel title="Workspace unavailable">
        <p role="alert">{loadError}</p>
        <Button
          className="btn"
          onClick={() => {
            setFailedRead(undefined);
            setAttempt((n) => n + 1);
          }}
        >
          Retry
        </Button>
      </Panel>
    );
  if (!records && !recordsPending) return <RouteLoading />;
  return (
    <StudioContext.Provider
      value={{
        total: records?.total,
        centralizedBusinessSettings:
          records && 'capabilities' in records
            ? records.capabilities?.centralizedBusinessSettings
            : undefined,
        data: records?.data ?? independentContext.data,
        recordsPending,
        role,
        estimateDrafts,
        legacyEstimateDrafts,
        draftOwner,
        verified,
        run,
        saving,
        error,
        clearError: () => setError(''),
        refresh: () => setAttempt((n) => n + 1),
      }}
    >
      {source !== 'independent' && loadError && (
        <Panel title="Workspace connection interrupted">
          <p role="status">{loadError}</p>
          <Button
            className="btn"
            onClick={() => {
              setFailedRead(undefined);
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </Button>
        </Panel>
      )}
      {saving && (
        <p role="status" className="sr-only">
          Saving changes…
        </p>
      )}
      {confirmation && (
        <div
          className="print-hidden studio-feedback studio-feedback-success"
          role="status"
        >
          <p className="studio-icon-heading">
            <WorkspaceIcon name="success" className="size-5 shrink-0" />
            {confirmation}
          </p>
          <Button
            className="text-sm underline"
            onClick={() => setConfirmation('')}
          >
            Dismiss
          </Button>
        </div>
      )}

      {error && (
        <p
          className="print-hidden studio-feedback studio-feedback-error"
          role="status"
        >
          <span className="studio-icon-heading">
            <WorkspaceIcon name="failure" className="size-5 shrink-0" />
            {error}
          </span>
        </p>
      )}
      <StudioRouteBoundary pathname={pathname}>
        <Routes>
          <Route
            index
            element={
              <Navigate
                to={
                  role === 'custom'
                    ? customHome(accountSession.access)
                    : role === 'editor'
                      ? '/delivery'
                      : '/dashboard'
                }
                replace
              />
            }
          />
          {(role === 'owner' ||
            (role === 'custom' &&
              hasNativeAccess(accountSession.access, route))) && (
            <Route path="/website/*" element={<Website key={accountEmail} />} />
          )}
          <Route path="/profile" element={<ApplicationSettings />} />
          <Route
            path="/settings/:category?"
            element={<ApplicationSettings />}
          />
          {role === 'custom' ? (
            <>
              {screens
                .filter(
                  ({ path }) =>
                    !customEditBlocked &&
                    hasNativeAccess(accountSession.access, route) &&
                    hasNativeAccess(accountSession.access, path),
                )
                .map(renderWorkspaceRoute)}
              {hasNativeAccess(accountSession.access, '/media') && (
                <Route path="/media" element={<Media />} />
              )}
              <Route
                path="/access/*"
                element={
                  <Navigate to={customHome(accountSession.access)} replace />
                }
              />
              <Route
                path="*"
                element={
                  <Panel title="This page is unavailable to your access role">
                    <Button
                      onClick={() =>
                        navigate(customHome(accountSession.access), {
                          replace: true,
                        })
                      }
                    >
                      Back to workspace
                    </Button>
                  </Panel>
                }
              />
            </>
          ) : role === 'editor' ? (
            <>
              <Route path="/my-shoots" element={<MyShoots />} />
              {accountSession.memberId ? (
                <>
                  <Route path="/delivery" element={<DeliveryPage />} />
                  <Route path="/delivery/:id" element={<EditingDetail />} />
                </>
              ) : (
                <Route
                  path="/delivery/*"
                  element={
                    <Panel>
                      <h1>Editing &amp; Delivery</h1>
                      <p>
                        No assignments yet. Ask the Studio owner to link your
                        team profile.
                      </p>
                    </Panel>
                  }
                />
              )}
              <Route
                path="*"
                element={
                  <Panel title="Owner access required">
                    <p>Editors can work on their assigned deliveries.</p>
                    <Navigate to="/delivery" replace />
                  </Panel>
                }
              />
            </>
          ) : (
            <>
              {role === 'owner' && <Route path="/media" element={<Media />} />}
              {screens
                .filter(
                  ({ path }) =>
                    role === 'owner' ||
                    (!path.startsWith('/team-payments') &&
                      path !== '/activity-log'),
                )
                .map(renderWorkspaceRoute)}
              <Route path="*" element={<Missing label="Page not found" />} />
            </>
          )}
        </Routes>
      </StudioRouteBoundary>
    </StudioContext.Provider>
  );
}
