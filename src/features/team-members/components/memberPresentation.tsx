import { Button } from '../../../components/ui/controls/Fields';
import { type Person } from '../teamMemberModel';

export function memberSkills(m: Person) {
  return m.skillLabels ?? [...new Set([...m.roles, ...m.skills])];
}

export function State({
  error,
  reload,
}: {
  error?: string;
  reload: () => void;
}) {
  return error ? (
    <div role="alert" className="panel flex items-center justify-between gap-3">
      <p>{error}</p>
      <Button onClick={reload}>Retry</Button>
    </div>
  ) : (
    <div role="status" className="panel grid gap-3">
      <span className="sr-only">Loading members</span>
      {[1, 2, 3, 4].map((n) => (
        <div
          key={n}
          className="h-12 rounded-md bg-surface-muted motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}

export function Avatar({
  name,
  photo,
  large = false,
}: {
  name: string;
  photo?: string;
  large?: boolean;
}) {
  const size = large ? 'size-16 text-lg' : 'size-9 text-xs';
  return photo ? (
    <img
      alt=""
      src={photo}
      className={size + ' shrink-0 rounded-full object-cover'}
    />
  ) : (
    <span
      aria-hidden
      className={
        size +
        ' grid shrink-0 place-items-center rounded-full bg-selected font-semibold text-selected-ink'
      }
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((x) => x[0])
        .join('')
        .toUpperCase() || '+'}
    </span>
  );
}

export function Availability({ value }: { value: string }) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ' +
        (value === 'Available'
          ? 'bg-success-surface text-success'
          : value === 'Booked'
            ? 'bg-selected text-selected-ink'
            : 'bg-surface-muted text-muted')
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}
