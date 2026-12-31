import { createContext, useContext } from 'react';
import { useQuery } from './useQuery';

type Query<T> = ReturnType<typeof useQuery<T>>;
export const RouteQueries = createContext<ReadonlyMap<
  string,
  Query<unknown>
> | null>(null);

export function useRouteQuery<T>(path: string) {
  const active = useContext(RouteQueries)?.get(path);
  const local = useQuery<T>(active ? '' : path);
  return (active as Query<T> | undefined) ?? local;
}
