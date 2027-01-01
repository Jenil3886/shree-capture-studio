import { useEffect, useState } from 'react';
import { api } from '../quotationModels';

export function useQuotationsAvailability() {
  const [status, setStatus] = useState<
    'loading' | 'enabled' | 'disabled' | 'unavailable'
  >('loading');
  useEffect(() => {
    const abort = new AbortController();
    void api<{ enabled: boolean }>('status', undefined, abort.signal)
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

export function useQuotationsEnabled() {
  return useQuotationsAvailability() === 'enabled';
}

export function useQuotationStates() {
  const [states, setStates] = useState<Record<string, string>>({});
  useEffect(() => {
    const abort = new AbortController();
    const refresh = () => {
      void api<Record<string, string>>('states', undefined, abort.signal)
        .then((result) => {
          if (!abort.signal.aborted) setStates(result);
        })
        .catch(() => {});
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      abort.abort();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return states;
}
