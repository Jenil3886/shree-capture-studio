import { type Scope, type Totals } from '../structuredEstimate';
import { MoneyText } from './StructuredFields';
import { priceStates } from './StructuredPriceFields';
import { dueText } from './StructuredTimingFields';

export function CommercialSummary({
  scope,
  totals,
}: {
  scope: Scope;
  totals?: Totals;
}) {
  return (
    <div className="stack">
      <p>
        Base package{' '}
        <strong>
          <MoneyText paise={scope.basePaise} />
        </strong>
      </p>
      {!!scope.lines.length && (
        <ul className="structured-list">
          {scope.lines.map((line) => (
            <li key={line.id}>
              {line.name || 'Unnamed price line'} · {line.quantity} ×{' '}
              {line.onRequest ? (
                'Price on request'
              ) : (
                <>
                  <MoneyText paise={line.unitPaise} /> per {line.unit}
                </>
              )}
              {' · '}
              {priceStates.find(([key]) => key === line.state)?.[1]}
              {totals && !line.onRequest && (
                <>
                  {' '}
                  ·{' '}
                  <MoneyText
                    paise={
                      totals.priced.find((entry) => entry.id === line.id)
                        ?.quotedPaise ?? 0
                    }
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {totals && (
        <dl className="structured-totals">
          <div>
            <dt>Subtotal</dt>
            <dd>
              <MoneyText paise={totals.subtotalPaise} />
            </dd>
          </div>
          <div>
            <dt>Discount</dt>
            <dd>
              <MoneyText paise={totals.discountPaise} />
            </dd>
          </div>
          <div>
            <dt>Tax · {scope.tax.treatment}</dt>
            <dd>
              <MoneyText paise={totals.taxPaise} />
            </dd>
          </div>
          <div>
            <dt>Final payable</dt>
            <dd>
              <strong>
                <MoneyText paise={totals.totalPaise} />
              </strong>
            </dd>
          </div>
        </dl>
      )}
      {!!scope.milestones.length && (
        <ul className="structured-list">
          {scope.milestones.map((item) => (
            <li key={item.id}>
              {item.name || 'Unnamed milestone'} ·{' '}
              {item.mode === 'percentage'
                ? item.value / 100 + '% of total'
                : item.mode === 'fixed'
                  ? 'Fixed amount'
                  : 'Remaining balance'}
              {totals && (
                <>
                  {' '}
                  ·{' '}
                  <MoneyText
                    paise={
                      totals.amounts.find((row) => row.id === item.id)
                        ?.amountPaise ?? 0
                    }
                  />
                </>
              )}
              {' · '}
              {dueText(item.due, scope.events, scope.deliverables)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
