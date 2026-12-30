import { Button } from '../../../components/ui/controls/Fields';

export function Pending({
  error,
  reload,
}: {
  error?: string;
  reload: () => void;
}) {
  return error ? (
    <div className="flex flex-wrap items-center gap-3 p-4" role="alert">
      {error}
      <Button onClick={reload}>Retry</Button>
    </div>
  ) : (
    <p className="p-4 text-muted" role="status">
      Loading assignments…
    </p>
  );
}
