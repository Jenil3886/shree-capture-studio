import { Button } from '../../../components/ui/controls/Fields';

export function Progress({ value, total }: { value: number; total: number }) {
  return (
    <div className="grid gap-1 text-xs tabular-nums">
      <span>
        {total ? value + ' / ' + total + ' accepted' : 'Confirm scope'}
      </span>
      <div className="h-1 overflow-hidden rounded bg-line">
        <div
          className="h-full bg-progress"
          style={{ width: (total ? (100 * value) / total : 0) + '%' }}
        />
      </div>
    </div>
  );
}

export function Loading({
  error,
  reload,
}: {
  error?: string;
  reload: () => void;
}) {
  return (
    <div className="p-4" role="status">
      {error ? (
        <>
          {error} <Button onClick={reload}>Retry</Button>
        </>
      ) : (
        'Loading editing jobs…'
      )}
    </div>
  );
}
