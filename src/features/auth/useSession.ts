import { clearWorkspaceReads } from '../../services/http/workspaceReads';
import { activateSession, clearPrivateSession } from './privateSession';
import {
  connectionFailure,
  isConnectionInterruption,
  type ConnectionFailure,
} from '../../services/http/connection';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  announceSessionChange,
  ApiConnectionError,
  ApiError,
  requestJson,
  sessionChangeKey,
  sessionCheckEvent,
  sessionUnavailableEvent,
  watchSession,
} from '../../services/http/request';

type SessionIdentity = { email: string; role: string; expiresAt: string };

export type SessionStatus =
  'checking' | 'authenticated' | 'signed-out' | 'expired' | ConnectionFailure;

type SessionState<T> = {
  session?: T;
  status: SessionStatus;
  retrying?: ConnectionFailure;
  restoredAt?: number;
};

export function useSession<T extends SessionIdentity>(
  path: string,
  isSession: (value: unknown) => value is T,
  enabled = true,
) {
  const [state, setState] = useState<SessionState<T>>(() => ({
    status: 'checking',
  }));
  const request = useRef<AbortController | null>(null);
  const readIdentity = useRef<string | undefined>(undefined);
  const cancelBackoff = useRef<() => void>(() => {});
  const streamInterrupted = useRef(false);
  const streamFailures = useRef(0);
  const checkedAt = useRef(0);
  // A remote invalidation clears private state before the server confirms
  // whether the session ended or was replaced. Keep only this UI history.
  const hadVerifiedSession = useRef(false);
  const recovering = useRef(false);

  const run = useRef<() => void>(() => {});
  const [streamVersion, setStreamVersion] = useState(0);

  const refresh = useCallback(() => {
    streamFailures.current = 0;
    run.current();
  }, []);

  const reset = useCallback(() => {
    clearWorkspaceReads();
    clearPrivateSession();
    request.current?.abort();
    request.current = null;
    cancelBackoff.current();
    checkedAt.current = 0;
    setState({ status: 'checking' });
  }, []);

  const update = useCallback((value: T | null) => {
    request.current?.abort();
    request.current = null;
    cancelBackoff.current();
    clearWorkspaceReads();
    clearPrivateSession();
    checkedAt.current = Date.now();
    hadVerifiedSession.current = false;
    recovering.current = false;
    streamFailures.current = 0;
    setState({ status: value ? 'checking' : 'signed-out' });
    if (value) run.current();
    announceSessionChange();
  }, []);

  if (!enabled && (state.session || state.status !== 'checking'))
    setState({ status: 'checking' });

  useEffect(() => {
    if (!enabled) {
      hadVerifiedSession.current = false;
      recovering.current = false;
      return;
    }
    let disposed = false;
    let invalidating = false;
    let timer: number | undefined;
    let failures = 0;
    let transportFailed = false;
    let sessionActive = false;
    // A single cold request may span the entire host wake-up. Only failed
    // reads enter this scheduler. Never layer request retries over it.
    const delays = [1000, 3000, 8000, 15000, 30000, 15000];
    let notBefore = 0;
    let firstAttempt = 0;
    let streamProbeAt = 0;

    function cancelScheduled() {
      window.clearTimeout(timer);
      timer = undefined;
    }
    cancelBackoff.current = cancelScheduled;

    function schedule(delay: number) {
      if (
        disposed ||
        timer !== undefined ||
        document.visibilityState === 'hidden'
      )
        return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (document.visibilityState !== 'hidden') void check();
      }, delay);
    }

    function markChecking() {
      setState((current) =>
        current.status === 'signed-out' || current.status === 'expired'
          ? current
          : { ...current, status: 'checking' },
      );
    }

    async function check(invalidate = false) {
      if (disposed || request.current) return;
      cancelScheduled();
      if (invalidate) markChecking();
      if (!failures) firstAttempt = Date.now();
      const controller = new AbortController();
      const { signal } = controller;
      request.current = controller;
      try {
        const value = await requestJson<unknown>(
          path,
          { signal },
          {
            timeout: hadVerifiedSession.current ? 12000 : 75000,
          },
        );
        if (signal.aborted) return;
        checkedAt.current = Date.now();
        sessionActive = false;
        transportFailed = false;
        if (!isSession(value)) throw new ApiConnectionError('response');
        if (Date.parse(value.expiresAt) <= Date.now()) {
          clearWorkspaceReads();
          clearPrivateSession();
          setState({ status: 'expired' });
        } else {
          sessionActive = true;
          const identity = JSON.stringify([
            value.email,
            value.role,
            value.expiresAt,
            'access' in value ? value.access : undefined,
            'permissions' in value ? value.permissions : undefined,
            'memberId' in value ? value.memberId : undefined,
            'draftOwner' in value ? value.draftOwner : undefined,
          ]);
          if (identity !== readIdentity.current) clearWorkspaceReads();
          readIdentity.current = identity;
          activateSession(value);
          if (streamInterrupted.current) {
            streamInterrupted.current = false;
            setStreamVersion((version) => version + 1);
          }
          failures = 0;
          notBefore = 0;
          hadVerifiedSession.current = true;
          const restoredAt = recovering.current ? Date.now() : undefined;
          recovering.current = false;
          setState({ status: 'authenticated', session: value, restoredAt });
        }
      } catch (error) {
        if (signal.aborted) return;
        checkedAt.current = Date.now();
        sessionActive = false;
        transportFailed =
          error instanceof ApiConnectionError && error.kind !== 'response';
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          failures = 0;
          notBefore = 0;
        }
        if (error instanceof ApiError && error.status === 401) {
          clearWorkspaceReads();
          clearPrivateSession();
          recovering.current = false;
          const wasVerified = hadVerifiedSession.current;
          setState((current) => ({
            status:
              wasVerified || current.status === 'expired'
                ? 'expired'
                : 'signed-out',
          }));
        } else if (error instanceof ApiError && error.status === 403) {
          clearWorkspaceReads();
          clearPrivateSession();
          recovering.current = false;
          setState({ status: 'forbidden' });
        } else {
          const status = connectionFailure(error);
          const transient =
            isConnectionInterruption(status) ||
            (error instanceof ApiError && error.status >= 500);
          const delay = transient ? delays[failures] : undefined;
          failures = transient ? failures + 1 : delays.length + 1;
          recovering.current ||= transient;
          const pendingStatus =
            delay !== undefined && failures < 3 && status !== 'offline'
              ? 'checking'
              : status;
          // Keep one scheduler for retries and surface the observed failure.
          setState((current) => ({
            ...current,
            status: pendingStatus,
            retrying:
              pendingStatus === 'checking' && status === 'initializing'
                ? status
                : undefined,
          }));
          if (delay !== undefined) {
            const wait = Math.max(
              delay,
              error instanceof ApiError ? (error.retryAfter ?? 0) : 0,
            );
            notBefore = Date.now() + wait;
            if (
              notBefore - firstAttempt < 90000 &&
              !(
                error instanceof ApiConnectionError &&
                error.kind === 'timeout' &&
                !hadVerifiedSession.current
              )
            )
              schedule(wait);
            else {
              failures = delays.length + 1;
              setState((current) => ({
                ...current,
                status,
                retrying: undefined,
              }));
            }
          }
        }
      } finally {
        if (request.current === controller) {
          request.current = null;
          invalidating = false;
        }
      }
    }

    const restart = () => {
      failures = 0;
      notBefore = 0;
      void check(true);
    };
    const invalidate = () => {
      if (invalidating && request.current) return;
      invalidating = true;
      // Authorization failures differ from connectivity failures. Drop the
      // old identity immediately, even if the recheck itself cannot connect.
      reset();
      restart();
    };
    const unavailable = () => {
      if (timer !== undefined || request.current || failures > delays.length)
        return;
      if (streamInterrupted.current) {
        const delay = Math.max(1000, streamProbeAt + 15000 - Date.now());
        streamProbeAt = Date.now() + delay;
        schedule(delay);
      } else schedule(Math.max(0, checkedAt.current + 5000 - Date.now()));
    };
    const recover = () => {
      if (failures > delays.length || request.current || timer !== undefined)
        return;
      if (notBefore > Date.now()) schedule(notBefore - Date.now());
      else void check(true);
    };
    const online = () => {
      // A connectivity transition may interrupt a transport backoff. Never
      // bypass a server Retry-After or start a second outstanding request.
      if (transportFailed && !request.current) restart();
      else if (!checkedAt.current || failures) recover();
    };
    const focus = () => {
      if (
        timer === undefined &&
        !request.current &&
        document.visibilityState === 'visible' &&
        streamFailures.current <= 6 &&
        (failures > 0 || Date.now() - checkedAt.current > 15_000)
      )
        recover();
    };
    const offline = () => {
      // Lock the mounted workspace while verifying. A connectivity hint
      // must not cancel a real response or prevent a localhost session read.
      if (!sessionActive) return;
      if (request.current) markChecking();
      else void check(true);
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) invalidate();
    };
    const storage = (event: StorageEvent) => {
      if (event.key === sessionChangeKey) {
        reset();
        restart();
      }
    };
    run.current = () => {
      if (!request.current) restart();
    };
    queueMicrotask(() => {
      if (!disposed) void check();
    });
    window.addEventListener('pageshow', restore);
    window.addEventListener('focus', focus);
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    window.addEventListener('storage', storage);
    window.addEventListener(sessionCheckEvent, invalidate);
    window.addEventListener(sessionUnavailableEvent, unavailable);
    document.addEventListener('visibilitychange', focus);
    return () => {
      disposed = true;
      request.current?.abort();
      request.current = null;
      cancelBackoff.current();
      run.current = () => {};
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('focus', focus);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      window.removeEventListener('storage', storage);
      window.removeEventListener(sessionCheckEvent, invalidate);
      window.removeEventListener(sessionUnavailableEvent, unavailable);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [enabled, isSession, path, reset]);

  const expiresAt = state.session?.expiresAt;
  const email = state.session?.email;
  const role = state.session?.role;
  useEffect(() => {
    if (!enabled || !expiresAt) return;
    const changed = () => {
      reset();
      setState({ status: 'expired' });
      run.current();
    };
    const timer = window.setTimeout(
      changed,
      Math.max(0, Date.parse(expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [enabled, email, expiresAt, path, role, reset]);

  useEffect(() => {
    if (!enabled || state.status !== 'authenticated' || !expiresAt) return;
    return watchSession(
      path + '/changes',
      () => {
        streamInterrupted.current = true;
        // Even a healthy session endpoint can sit behind a broken event stream.
        // Require manual recovery after repeated streams without a heartbeat.
        if (++streamFailures.current > 6) {
          setState((current) => ({ ...current, status: 'unavailable' }));
          return;
        }
        window.dispatchEvent(new Event(sessionUnavailableEvent));
      },
      () => {
        reset();
        run.current();
      },
      () => {
        streamFailures.current = 0;
      },
    );
  }, [
    enabled,
    email,
    expiresAt,
    path,
    role,
    state.status,
    streamVersion,
    reset,
  ]);

  return { ...state, refresh, update };
}

export function isSessionIdentity(
  value: unknown,
): value is SessionIdentity & { authenticated: true } {
  return (
    !!value &&
    typeof value === 'object' &&
    'authenticated' in value &&
    value.authenticated === true &&
    'email' in value &&
    typeof value.email === 'string' &&
    'role' in value &&
    typeof value.role === 'string' &&
    'expiresAt' in value &&
    typeof value.expiresAt === 'string' &&
    Number.isFinite(Date.parse(value.expiresAt))
  );
}
