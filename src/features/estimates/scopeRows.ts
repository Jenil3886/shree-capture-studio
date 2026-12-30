import { type CatalogEntry, type Ref } from './structuredEstimate';

export function changeRow<T extends { id: string }>(
  items: T[],
  id: string,
  patch: Partial<T>,
) {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function dropRow<T extends { id: string }>(items: T[], id: string) {
  return items.filter((item) => item.id !== id);
}

export const reference = ({ id, revision }: CatalogEntry): Ref => ({
  id,
  revision,
});
