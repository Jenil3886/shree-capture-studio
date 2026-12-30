import { useState, useEffect, useContext } from 'react';
import { studioRequest } from '../services/http/api';
import {
  cachedCatalogue,
  shareWorkspaceRead,
} from '../services/http/workspaceReads';
import { AccountContext } from '../features/auth/account';
import { sessionScope } from '../features/auth/privateSession';

export function useQuery<T>(path: string, { keepOnRefresh = false } = {}) {
  const account = useContext(AccountContext)?.session;
  const scope = account
    ? JSON.stringify([sessionScope(account), account.access])
    : '';
  const [version, bump] = useState(0);
  const [response, receive] = useState<{
    scope: string;
    path: string;
    version: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!path) return;
    const c = new AbortController();
    const read = (signal: AbortSignal) =>
      studioRequest<T>(path, undefined, signal);
    const pending = scope
      ? shareWorkspaceRead(scope, path, c.signal, read)
      : read(c.signal);
    pending.then(
      (data) => {
        if (!c.signal.aborted) receive({ scope, path, version, data });
      },
      (error: unknown) => {
        if (!c.signal.aborted)
          receive({
            scope,
            path,
            version,
            error:
              error instanceof Error
                ? error.message
                : 'Could not load Studio data.',
          });
      },
    );
    return () => c.abort();
  }, [path, scope, version]);

  const same =
    response?.scope === scope && response.path === path ? response : undefined;
  const current = same?.version === version ? same : undefined;
  const cached =
    scope && !same && !version ? cachedCatalogue<T>(scope, path) : undefined;
  return {
    data: current?.data ?? (keepOnRefresh ? same?.data : undefined) ?? cached,
    error: current?.error,
    loading: !!path && !current,
    reload: () => bump((x) => x + 1),
  };
}
