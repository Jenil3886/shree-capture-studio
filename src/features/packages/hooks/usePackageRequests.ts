import { useEffect, useRef, useState } from 'react';
import { uid } from '../../../types/model';
import { sampleRequest, sampleWrite } from '../samplePackages';

export function usePackageRead<T>(
  path: string | undefined,
  attempt: number | string,
) {
  const [result, setResult] = useState<{
    path: string;
    attempt: number | string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (path === undefined) return;
    const abort = new AbortController();
    void sampleRequest<T>(path, abort.signal).then(
      (data) => {
        if (!abort.signal.aborted) setResult({ path, attempt, data });
      },
      (error: Error) => {
        if (!abort.signal.aborted)
          setResult({ path, attempt, error: error.message });
      },
    );
    return () => abort.abort();
  }, [path, attempt]);
  if (result?.path === path && result?.attempt === attempt) return result;
  return path?.startsWith('?') && result?.data
    ? { ...result, error: undefined }
    : undefined;
}

export function usePackageWrite() {
  const request = useRef<{ digest: string; requestId: string } | undefined>(
    undefined,
  );
  const active = useRef(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function write(
    path: string,
    body: object,
    done: (id: string) => void,
    inConfirmation = false,
  ) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setStatus('');
    const digest = JSON.stringify([path, body]);
    if (request.current?.digest !== digest)
      request.current = { digest, requestId: uid() };
    try {
      const result = await sampleWrite<{ id: string }>(path, {
        ...body,
        requestId: request.current.requestId,
      });
      request.current = undefined;
      done(result.id);
    } catch (error) {
      if (inConfirmation) throw error;
      setStatus((error as Error).message);
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { busy, status, setStatus, write };
}
