import {
  replacePaymentConfirmation,
  useConfirmation,
} from '../../../app/providers/confirmation';
import { Input, Button } from '../../../components/ui/controls/Fields';
import { Num } from './StructuredFields';
import { Field } from '../../../components/ui/ui';
import {
  uid,
  type DocumentRecord,
  estimatePaymentTriggers,
  type EstimatePaymentTerm,
  type EstimatePaymentTrigger,
  type QuoteVersion,
} from '../../../types/model';
import { toPaise } from '../../../utils/currency';
import { quoteTotal } from '../../finance/workspaceMoney';

export function EstimatePaymentTerms({
  terms,
  inherited,
  defaults,
  onChange,
}: {
  terms: EstimatePaymentTerm[];
  inherited: boolean;
  defaults?: EstimatePaymentTerm[];
  onChange: (value: EstimatePaymentTerm[]) => void;
}) {
  const confirm = useConfirmation();
  function update(id: string, patch: Partial<EstimatePaymentTerm>) {
    onChange(
      terms.map((term) => (term.id === id ? { ...term, ...patch } : term)),
    );
  }

  return (
    <div className="mt-4 grid gap-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Edit milestones</h4>
        <Button
          className="btn"
          type="button"
          disabled={terms.length >= 24}
          onClick={() =>
            onChange([
              ...terms,
              { id: uid(), name: '', mode: 'fixed', value: 0 },
            ])
          }
        >
          Add milestone
        </Button>
      </div>
      <p className="text-xs text-muted">
        {inherited
          ? 'Inherited from the approved Studio schedule. You can adjust it for this estimate.'
          : 'Enter the agreed terms. Amounts must add up to the quotation total.'}
      </p>
      {!!defaults?.length && !inherited && (
        <Button
          className="btn justify-self-start"
          type="button"
          onClick={() => {
            const replace = () => onChange(defaults);
            if (terms.length)
              confirm({ ...replacePaymentConfirmation, onConfirm: replace });
            else replace();
          }}
        >
          Use approved studio schedule
        </Button>
      )}
      {terms.map((term, index) => (
        <div
          key={term.id}
          className="grid items-end gap-2 rounded-md border border-line p-3 sm:grid-cols-2"
        >
          <Field label={`Milestone ${index + 1} name`}>
            <Input
              required
              maxLength={300}
              value={term.name}
              onChange={(e) => update(term.id, { name: e.target.value })}
            />
          </Field>
          <Field label="Amount type">
            <select
              value={term.mode}
              onChange={(e) =>
                update(term.id, {
                  mode: e.target.value as EstimatePaymentTerm['mode'],
                  value: 0,
                })
              }
            >
              <option value="fixed">Fixed amount</option>
              <option value="percentage">Percentage of total</option>
              <option value="remaining">Remaining balance</option>
            </select>
          </Field>
          <Field label="Payment trigger">
            <select
              value={term.paymentTrigger ?? ''}
              onChange={(e) =>
                update(term.id, {
                  paymentTrigger: (e.target.value || undefined) as
                    EstimatePaymentTrigger | undefined,
                })
              }
            >
              <option value="">Choose trigger</option>
              {Object.entries(estimatePaymentTriggers).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {term.mode !== 'remaining' && (
            <Num
              label={
                term.mode === 'percentage' ? 'Percentage (%)' : 'Amount (₹)'
              }
              value={term.value}
              scale={100}
              max={term.mode === 'percentage' ? 100 : 100000000}
              change={(value) => update(term.id, { value: value ?? 0 })}
            />
          )}
          <Button
            className="btn justify-self-start"
            type="button"
            aria-label={`Remove milestone ${index + 1}`}
            onClick={() =>
              onChange(terms.filter((item) => item.id !== term.id))
            }
          >
            Remove
          </Button>
        </div>
      ))}
    </div>
  );
}

export function previewSchedule(
  version: QuoteVersion,
): DocumentRecord['paymentSchedule'] {
  const total = toPaise(quoteTotal(version));
  const terms = version.paymentTerms ?? [];
  const shares = terms.map((term) =>
    term.mode === 'percentage' ? total * term.value : 0,
  );
  const amounts = terms.map((term, index) =>
    term.mode === 'fixed' ? term.value : Math.floor(shares[index] / 10000),
  );
  const pennies =
    Math.round(shares.reduce((sum, share) => sum + share, 0) / 10000) -
    shares.reduce((sum, share) => sum + Math.floor(share / 10000), 0);
  shares
    .map((share, index) => ({ index, remainder: share % 10000 }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .slice(0, pennies)
    .forEach(({ index }) => amounts[index]++);
  const remaining = total - amounts.reduce((sum, amount) => sum + amount, 0);
  return terms.map((term, index) => ({
    id: term.id,
    label: term.name,
    paymentTrigger: term.paymentTrigger,
    amount: (term.mode === 'remaining' ? remaining : amounts[index]) / 100,
    ...(term.mode === 'percentage' && { percentage: term.value / 100 }),
  }));
}
