import {
  ConnectionRestored,
  ConnectionScreen,
} from '../../components/feedback/connection/ConnectionScreen';
import {
  connectionFailure,
  type ConnectionFailure,
} from '../../services/http/connection';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  readWithRetry,
  studioRequest,
  type OwnerSession,
} from '../../services/http/api';
import type { SessionStatus } from '../../features/auth/useSession';
import SignIn from '../../features/auth/pages/SignIn';
import { RequestAccessLink } from '../../features/auth/pages/PasswordAccess';

export function StudioEntry({
  revoked,
  onAccess,
  expired,
  required,
}: {
  expired: boolean;
  revoked: boolean;
  required: boolean;
  onAccess: (session: OwnerSession) => void;
}) {
  const [check, setCheck] = useState<{
    status: 'loading' | 'setup' | 'login' | ConnectionFailure;
    phase?: ConnectionFailure;
  }>(() => ({ status: 'loading' }));
  const run = useRef<() => void>(() => {});

  useEffect(() => {
    let pending: AbortController | undefined;

    let interrupted = false;
    async function verify() {
      if (pending) return;
      interrupted = false;
      const controller = new AbortController();
      const { signal } = controller;
      pending = controller;
      setCheck({ status: 'loading' });
      try {
        const result = await readWithRetry(
          () =>
            studioRequest<{ setupRequired: boolean }>(
              'access/bootstrap-status',
              undefined,
              signal,
            ),
          signal,
          (error) =>
            setCheck({ status: 'loading', phase: connectionFailure(error) }),
        );
        if (signal.aborted) return;
        if (typeof result?.setupRequired !== 'boolean') {
          setCheck({ status: 'error' });
          return;
        }
        setCheck({ status: result.setupRequired ? 'setup' : 'login' });
      } catch (error) {
        if (!signal.aborted) {
          const status = connectionFailure(error);
          interrupted =
            status === 'offline' ||
            status === 'network' ||
            status === 'timeout';
          setCheck({ status });
        }
      } finally {
        if (pending === controller) pending = undefined;
      }
    }

    const retry = () => void verify();
    run.current = retry;
    retry();
    const recover = () => {
      if (interrupted) retry();
    };
    window.addEventListener('online', recover);
    return () => {
      pending?.abort();
      run.current = () => {};
      window.removeEventListener('online', recover);
    };
  }, []);

  if (check.status === 'setup') {
    return (
      <RequestAccessLink
        purpose="setup"
        onSetupRequested={() => run.current()}
      />
    );
  }
  if (check.status === 'login') {
    return (
      <SignIn
        onAccess={onAccess}
        expired={expired}
        required={required}
        revoked={revoked}
      />
    );
  }
  return (
    <ConnectionScreen
      state={
        check.status === 'loading' ? (check.phase ?? 'setup') : check.status
      }
      busy={check.status === 'loading'}
      retry={() => run.current()}
    />
  );
}

export function SessionProblem({
  status,
  retrying,
  retry,
  preserveDrafts = false,
  reconnecting = false,
}: {
  status: SessionStatus;
  retrying?: ConnectionFailure;
  retry: () => void;
  preserveDrafts?: boolean;
  reconnecting?: boolean;
}) {
  const state =
    status === 'checking'
      ? (retrying ?? (reconnecting ? 'reconnecting' : 'startup'))
      : status === 'authenticated' ||
          status === 'signed-out' ||
          status === 'expired'
        ? 'error'
        : status;
  return (
    <ConnectionScreen
      state={state}
      busy={status === 'checking'}
      retry={retry}
      preserveDrafts={preserveDrafts}
    />
  );
}

export function ProtectedStudio({
  verified,
  status,
  retrying,
  retry,
  restoredAt,
  children,
}: {
  verified: boolean;
  status: SessionStatus;
  retrying?: ConnectionFailure;
  retry: () => void;
  restoredAt?: number;
  children: ReactNode;
}) {
  const region = useRef<HTMLDivElement>(null);
  const suspended = useRef<HTMLDialogElement[]>([]);
  useLayoutEffect(() => {
    if (!verified) {
      // Modal dialogs in the top layer escape their ancestor's inert state.
      suspended.current = Array.from(
        region.current?.querySelectorAll<HTMLDialogElement>('dialog[open]') ??
          [],
      );
      suspended.current.forEach((dialog) => dialog.close());
    } else {
      suspended.current.forEach((dialog) => {
        if (dialog.isConnected && !dialog.open) dialog.showModal();
      });
      suspended.current = [];
    }
  }, [verified]);
  return (
    <>
      {!verified && (
        <SessionProblem
          status={status}
          retrying={retrying}
          retry={retry}
          preserveDrafts
          reconnecting
        />
      )}
      <div ref={region} hidden={!verified} inert={!verified}>
        {verified && restoredAt !== undefined && (
          <ConnectionRestored key={restoredAt} />
        )}
        {children}
      </div>
    </>
  );
}
