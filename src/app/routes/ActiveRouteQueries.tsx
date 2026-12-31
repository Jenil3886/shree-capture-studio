import type { ReactNode } from 'react';
import { useQuery } from '../../hooks/useQuery';
import { RouteQueries } from '../../hooks/useRouteQuery';
import { businessDay } from '../../utils/businessDay';

export function ActiveRouteQueries({
  route,
  search,
  enabled,
  children,
}: {
  route: string;
  search: string;
  enabled: boolean;
  children: ReactNode;
}) {
  const params = new URLSearchParams(search);
  const month = (params.get('date') || businessDay()).slice(0, 7);
  const calendarPath = route === '/calendar';
  const assignmentPath = route === '/assignments';
  const schedule = calendarPath ? 'assignments/schedule?month=' + month : '';
  const deadlines = calendarPath ? 'editing/calendar?month=' + month : '';
  const work = assignmentPath ? 'assignments?' + params : '';
  const scheduleQuery = useQuery(enabled ? schedule : '');
  const deadlinesQuery = useQuery(enabled ? deadlines : '');
  const workQuery = useQuery(enabled ? work : '');
  const queries = new Map([
    [schedule, scheduleQuery],
    [deadlines, deadlinesQuery],
    [work, workQuery],
  ]);
  return (
    <RouteQueries.Provider value={queries}>{children}</RouteQueries.Provider>
  );
}
