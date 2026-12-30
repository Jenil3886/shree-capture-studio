import { useAccount } from '../../auth/account';
import { ExportPages } from './FinanceOptions';
import { Reports } from '../../reports/pages/Reports';
import { useQuery } from '../../../hooks/useQuery';
import { DateRangePicker, allDates } from '../../../components/ui/controls/DateRangePicker';
import { Button } from '../../../components/ui/controls/Fields';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heading, Metric, Panel, Rows } from '../../../components/ui/ui';
import { money } from '../../../utils/currency';
import { useStudio } from '../../../store/store';

export const periods = [
  ['All dates', '', ''],
  ['Oct–Dec 2026', '2026-10-01', '2026-12-31'],
  ['Jul–Sep 2026', '2026-07-01', '2026-09-30'],
  ['FY 2026–27', '2026-04-01', '2027-03-31'],
] as const;

type Legacy = {
  revision: number;
  total: number;
  items: {
    id: string;
    total: number;
    name: string;
    status: string;
    received: number;
    due: number;
    cost: number;
    profit: number;
  }[];
  cash: number;
  completedValue: number;
  overhead: number;
  direct: number;
  vendor: number;
};

export function ProfitLoss() {
  const { role } = useStudio();
  const [legacy, setLegacy] = useState(false);
  const { session } = useAccount();
  if (role !== 'owner' && !session.access?.['profit-loss']?.details)
    return <LegacyProfit />;
  return legacy ? (
    <>
      <button className="btn" onClick={() => setLegacy(false)}>
        ← Integrated report
      </button>
      <LegacyProfit />
    </>
  ) : (
    <Reports legacy={() => setLegacy(true)} />
  );
}

function LegacyProfit() {
  const { role } = useStudio();
  const scoped = role === 'custom';
  const [period, setPeriod] = useState(allDates);
  const [page, turn] = useState(1);
  const url =
    'billing?' +
    new URLSearchParams({
      view: 'legacy',
      from: period.start,
      to: period.end,
      page: String(page),
    });
  const { data, error, reload, loading } = useQuery<Legacy>(url);
  if (error)
    return (
      <p role="alert">
        {error} <Button onClick={reload}>Retry</Button>
      </p>
    );
  if (!data) return <p role="status">Loading financial history…</p>;
  const {
    items: bookings,
    completedValue,
    direct,
    overhead,
    vendor,
    cash,
    total,
  } = data;
  return (
    <>
      <Heading
        title="Profit & Loss"
        eyebrow="Photography only · Excludes standalone editing and private team costs"
        actions={
          <>
            <DateRangePicker
              value={period}
              onValueChange={(v) => {
                turn(1);
                setPeriod(v);
              }}
              presets={periods}
            />
            {!scoped && (
              <ExportPages<Legacy>
                disabled={loading}
                name="profit-and-loss"
                url={url}
                head={[
                  'Booking',
                  'Package',
                  'Received',
                  'Due',
                  'Direct expenses',
                  'Booking profit',
                ]}
                read={(r) => ({
                  total: r.total,
                  rows: r.items.map((b) => [
                    b.name,
                    b.total,
                    b.received,
                    b.due,
                    b.cost,
                    b.profit,
                  ]),
                })}
                footer={(r) => [
                  ['Completed booking value', r.completedValue],
                  ['Completed direct expenses', r.direct],
                  ['Studio overhead', r.overhead],
                  [
                    'Photography result',
                    r.completedValue - r.direct - r.overhead,
                  ],
                  ['Vendor Payable', r.vendor],
                ]}
              />
            )}
          </>
        }
      />
      <Panel title="Booking-Level Profitability (Before Overhead)">
        <Rows
          head={[
            'Booking',
            'Package',
            'Received',
            'Due',
            'Direct Expenses',
            'Booking Profit',
          ]}
          rows={bookings.map((b) => [
            scoped ? (
              b.name + ' · ' + b.status
            ) : (
              <Link
                to={'/bookings/' + b.id}
                className="font-semibold hover:underline"
              >
                {b.name} · {b.status}
              </Link>
            ),
            money(b.total),
            money(b.received),
            money(b.due),
            money(b.cost),
            money(b.profit),
          ])}
        />
      </Panel>
      <div className="grid gap-4 md:grid-cols-2">
        {(total > 25 || page > 1) && (
          <div className="actions md:col-span-2">
            <Button
              disabled={loading || page <= 1}
              onClick={() => turn(page - 1)}
            >
              Previous
            </Button>
            {page} / {Math.ceil(total / 25)}
            <Button
              disabled={loading || page * 25 >= total}
              onClick={() => turn(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
        <Panel title="Period Summary">
          <Rows
            head={['Item', 'Amount']}
            rows={[
              ['Completed bookings', money(completedValue)],
              ['Direct expenses', money(-direct)],
              ['Studio overhead', money(-overhead)],
              ['Photography result', money(completedValue - direct - overhead)],
            ]}
          />
        </Panel>
        <Panel title="Cash Collected & Vendor Payables">
          <Metric
            title="Net client cash · all projects and advances"
            value={money(cash)}
          />
          <Metric title="Vendor Payable" value={money(vendor)} />
        </Panel>
      </div>
    </>
  );
}
