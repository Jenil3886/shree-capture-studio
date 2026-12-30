import { useState } from 'react';
import { Button } from '../../../components/ui/controls/Fields';
import {
  Choice,
  MoneyText,
  Num,
  Section,
  SmallButton,
  Text,
} from './StructuredFields';
import { changeRow, dropRow } from '../scopeRows';
import { uid } from '../../../types/model';
import { useStudio } from '../../../store/store';
import {
  costKinds,
  structuredRequest,
  type Cost,
  type Result,
  type Version,
} from '../structuredEstimate';
import { useRead, useWriteKey } from '../hooks/useStructuredEstimate';

export function CostPlan({
  version,
  editable,
}: {
  version: Version;
  editable: boolean;
}) {
  const { role } = useStudio();
  const path = 'costs/' + version.quoteId + '/' + version.version;
  const initial = useRead<{ revision: number; rows: Cost[] }>(
    role === 'owner' ? path : undefined,
  );
  const [draft, setDraft] = useState<{ revision: number; rows: Cost[] }>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const withKey = useWriteKey();
  const current = draft ?? initial?.data;
  if (role !== 'owner') return null;
  if (!current)
    return (
      <p role={initial?.error ? 'alert' : 'status'}>
        {initial?.error ?? 'Loading internal cost plan…'}
      </p>
    );
  const known = current.rows.reduce(
    (sum, item) => sum + (item.amountPaise ?? 0),
    0,
  );
  const unknown = current.rows.filter(
    (item) => item.amountPaise === null,
  ).length;
  const revenue = version.totals.totalPaise - version.totals.taxPaise;
  const gross = revenue - known;
  function change(rows: Cost[]) {
    setDraft({ ...current!, rows });
    setMessage('');
  }
  async function save() {
    setBusy(true);
    try {
      const result = await structuredRequest<Result>(path, withKey(current!));
      setDraft({ ...current!, revision: result.version });
      setMessage('Internal cost plan saved.');
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section title="Internal costing">
      <p>
        Estimated revenue <MoneyText paise={revenue} /> · Known costs{' '}
        <MoneyText paise={known} /> · {unknown} unknown cost rows
      </p>
      <p>
        {!current.rows.length || unknown > 0
          ? 'Partial gross profit'
          : 'Estimated gross profit'}{' '}
        <MoneyText paise={gross} />
        {revenue > 0 &&
          ' · ' + ((gross / revenue) * 100).toFixed(2) + '% margin'}
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset className="stack min-w-0" disabled={busy || !editable}>
          {current.rows.map((item, index) => (
            <fieldset className="structured-row" key={item.id}>
              <legend>Cost {index + 1}</legend>
              <div className="structured-grid">
                <Text
                  label="Cost name"
                  value={item.name}
                  required
                  change={(name) =>
                    change(changeRow(current.rows, item.id, { name }))
                  }
                />
                <Choice
                  label="Cost category"
                  value={item.category}
                  choices={costKinds}
                  change={(category) =>
                    change(changeRow(current.rows, item.id, { category }))
                  }
                />
                <Num
                  label="Estimated cost (₹)"
                  value={item.amountPaise ?? undefined}
                  scale={100}
                  optional
                  change={(value) =>
                    change(
                      changeRow(current.rows, item.id, {
                        amountPaise: value ?? null,
                      }),
                    )
                  }
                />
              </div>
              <SmallButton
                action={() => change(dropRow(current.rows, item.id))}
              >
                Remove cost
              </SmallButton>
            </fieldset>
          ))}
          <div className="structured-actions">
            <SmallButton
              action={() =>
                change([
                  ...current.rows,
                  {
                    id: uid(),
                    name: '',
                    category: 'Photographers',
                    amountPaise: null,
                  },
                ])
              }
            >
              Add internal cost
            </SmallButton>
            <Button className="btn primary">Save internal costs</Button>
          </div>
        </fieldset>
      </form>
      {message && <p role="status">{message}</p>}
    </Section>
  );
}
