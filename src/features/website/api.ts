import { useEffect, useState } from 'react';
import { ApiError, postJson, requestJson } from '../../services/http/request';
import type { EditorValue, Receipt } from './model';

const prefix = '/workspace/website';
export function useWebsiteRead<T>(path: string) {
  const [retry, setRetry] = useState(0);
  const key = path + '#' + retry;
  const [state, setState] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    void readWebsite<T>(path, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setState({
            key,
            error: error instanceof Error ? error.message : 'Try again.',
          });
      },
    );
    return () => controller.abort();
  }, [key, path]);
  const current = state?.key === key ? state : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: Boolean(path && !current),
    retry: () => setRetry((value) => value + 1),
  };
}

export function readWebsite<T>(path: string, signal?: AbortSignal) {
  return requestJson<T>(
    prefix + path,
    { signal },
    { checkSession: true, includeErrorDetails: true },
  );
}
export function websiteCommand(command: object, requestId: string) {
  return requestJson<Receipt>(
    prefix + '/commands',
    postJson({ requestId, command }),
    { checkSession: true, includeErrorDetails: true },
  );
}
export const problem = (error: unknown) =>
  error instanceof ApiError && error.details
    ? (error.details as {
        code: string;
        message: string;
        current?: number;
        contentId?: string;
        route?: string;
        rejected?: EditorValue;
        issues?: { path: (string | number)[]; message: string }[];
      })
    : undefined;
