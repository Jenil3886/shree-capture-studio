import { useRef, useState } from 'react';
import { studioRequest } from '../../../services/http/api';
import { useStudio } from '../../../store/store';

export function useSave() {
  const [busy, saving] = useState(false),
    [error, fail] = useState('');
  const pending = useRef({ id: '', body: '' });
  const { refresh } = useStudio();
  async function save(operation: object, done: (id: string) => void) {
    if (busy) return;
    const body = JSON.stringify(operation);
    if (body !== pending.current.body)
      pending.current = { body, id: crypto.randomUUID() };
    saving(true);
    fail('');
    try {
      const { id } = await studioRequest<{ id: string }>('assignments', {
        requestId: pending.current.id,
        operation,
      });
      pending.current = { id: '', body: '' };
      refresh();
      done(id);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not update assignment.');
    } finally {
      saving(false);
    }
  }
  return { busy, error, save };
}
