import { price } from '../billingModel';

export function Totals({ values }: { values: [string, number | null][] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))] gap-px overflow-hidden rounded-lg border border-line bg-line">
      {values.map(([label, n]) => (
        <div className="bg-surface p-3" key={label}>
          <p className="text-xs text-muted">{label}</p>
          <strong className="text-lg tabular-nums">{price(n)}</strong>
        </div>
      ))}
    </div>
  );
}
