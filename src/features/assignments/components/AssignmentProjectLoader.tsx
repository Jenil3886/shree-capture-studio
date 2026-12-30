import { type Project } from '../../../components/forms/ProjectPicker';
import { useEffect } from 'react';
import { useQuery } from '../../../hooks/useQuery';

export function LoadProject({
  id,
  select,
}: {
  id: string;
  select: (p: Project) => void;
}) {
  const { data, error } = useQuery<{ selected?: Project }>(
    'operations/projects?active=1&id=' + encodeURIComponent(id),
  );
  useEffect(() => {
    if (data?.selected?.id === id) select(data.selected);
  }, [data, id, select]);
  return error ? <p role="alert">{error}</p> : null;
}
