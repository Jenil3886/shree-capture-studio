import { useState } from 'react';
import { Button, Input } from '../../../components/ui/controls/Fields';
import { Field } from '../../../components/ui/ui';
import { api, message } from '../quotationModels';

type HistoricalRow = {
  key: string;
  number: string;
  approved: boolean;
  reasons: string[];
  fingerprint: string;
};

export function HistoricalReview() {
  const [rows, setRows] = useState<HistoricalRow[]>([]),
    [next, more] = useState<string | null>(),
    [status, note] = useState(''),
    [busy, lock] = useState(false);
  async function scan(after = '') {
    lock(true);
    try {
      const result = await api<{ items: HistoricalRow[]; next: string | null }>(
        'historical/review?after=' + encodeURIComponent(after),
      );
      setRows(result.items);
      more(result.next);
      note(
        result.items.length
          ? 'Review original documents and independent archive evidence.'
          : 'No missing source hashes on this page.',
      );
    } catch (e) {
      note(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <details>
      <summary>Historical quotation review</summary>
      <fieldset disabled={busy} className="stack">
        <Button type="button" className="btn" onClick={() => void scan()}>
          Run read-only check
        </Button>
        <p role="status">{status}</p>
        {rows.map((r) => (
          <form
            key={r.key}
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              lock(true);
              try {
                await api('historical/review', {
                  key: r.key,
                  fingerprint: r.fingerprint,
                  reference: fields.get('reference'),
                  decision: fields.get('approve') ? 'approve' : 'defer',
                });
                await scan();
                note('Review recorded. Original PDF and evidence preserved.');
              } catch (cause) {
                note(message(cause));
              } finally {
                lock(false);
              }
            }}
          >
            <strong>
              {r.number} · V{r.key.split(':')[1]} ·{' '}
              {r.approved
                ? 'Reconciled'
                : r.reasons.join(' · ') || 'Eligible for owner review'}
            </strong>
            {!r.approved && (
              <>
                <Field label="Evidence or manual review reference">
                  <Input name="reference" required maxLength={300} />
                </Field>
                {!r.reasons.length && (
                  <label>
                    <input type="checkbox" name="approve" /> I verified the
                    independent records and authorize reconciliation
                  </label>
                )}
                <Button className="btn">
                  Record decision (unchecked defers)
                </Button>
              </>
            )}
          </form>
        ))}
        {next && (
          <Button type="button" className="btn" onClick={() => void scan(next)}>
            Next page
          </Button>
        )}
      </fieldset>
    </details>
  );
}
