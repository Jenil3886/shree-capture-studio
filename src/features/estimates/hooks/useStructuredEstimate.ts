import { sampleRequest } from '../../packages/samplePackages';
import { useEffect, useRef, useState } from 'react';
import { uid } from '../../../types/model';
import { structuredRequest } from '../structuredEstimate';

export function useStructuredAvailability() {
  const [status, setStatus] = useState<
    'loading' | 'enabled' | 'disabled' | 'unavailable'
  >('loading');
  useEffect(() => {
    const abort = new AbortController();
    void structuredRequest<{ enabled: boolean }>(
      'status',
      undefined,
      abort.signal,
    )
      .then((result) => {
        if (!abort.signal.aborted)
          setStatus(result.enabled ? 'enabled' : 'disabled');
      })
      .catch(() => {
        if (!abort.signal.aborted) setStatus('unavailable');
      });
    return () => abort.abort();
  }, []);
  return status;
}

export function useStructuredEnabled() {
  return useStructuredAvailability() === 'enabled';
}

export function useRead<T>(path?: string, attempt = 0, fromPackage = false) {
  const [result, setResult] = useState<{
    path: string;
    attempt: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    const read = fromPackage
      ? sampleRequest<T>(path, abort.signal)
      : structuredRequest<T>(path, undefined, abort.signal);
    void read
      .then((data) => {
        if (!abort.signal.aborted) setResult({ path, attempt, data });
      })
      .catch((error: Error) => {
        if (!abort.signal.aborted)
          setResult({ path, attempt, error: error.message });
      });
    return () => abort.abort();
  }, [path, attempt, fromPackage]);
  return result?.path === path && result?.attempt === attempt
    ? result
    : undefined;
}

export function useWriteKey() {
  const previous = useRef<{ digest: string; key: string } | undefined>(
    undefined,
  );
  return (body: object) => {
    const digest = JSON.stringify(body);
    if (previous.current?.digest !== digest)
      previous.current = { digest, key: uid() };
    return { ...body, requestId: previous.current.key };
  };
}
