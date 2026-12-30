import {
  LoadingCards,
  LoadingRows,
} from '../../../components/ui/loading/LoadingSkeleton';
import { useAccount } from '../../auth/account';
import { FinanceOptions, ExportPages } from './FinanceOptions';
import { useSalesList } from '../../sales/sales';
import {
  FilterBar,
  SearchBox,
  range,
} from '../../../components/navigation/FilterBar';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import { draftAmount } from '../../../utils/numericInput';
import { Tabs } from '../../../components/ui/controls/Fields';
import {
  allDates,
  type DateRange,
} from '../../../components/ui/controls/DateRangePicker';
import { Button, Input } from '../../../components/ui/controls/Fields';
import { Select, Option, DatePicker } from '../../../components/ui/controls';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Dialog,
  DialogActions,
  Field,
  Heading,
  Metric,
  Panel,
  Rows,
} from '../../../components/ui/ui';
import { expensesPaid } from '../workspaceMoney';
import { money } from '../../../utils/currency';
import { today } from '../../../utils/dates';
import { type Expense } from '../../../types/model';
import { useStudio } from '../../../store/store';
import { periods } from './ProfitLoss';

type ExpensesPage = {
  revision: number;
  total: number;
  data: { expenses: Expense[] };
};

export function Expenses() {
  const { data, run, role, recordsPending } = useStudio();
  const scoped = role === 'custom';
  const { session } = useAccount();
  const grant = session.access?.expenses;
  const canAdd = !scoped || (grant?.scope === 'all' && grant.create);
  const canPay = !scoped || (grant?.scope === 'all' && grant.pay);
  const [params, setParams] = useSearchParams();
  const [add, setAdd] = useState(params.has('booking') || params.has('new'));
  const [pay, setPay] = useState<Expense>();
  const { pager, query, setQuery, update } = useSalesList('');
  const tab = params.get('tab') || 'All Expenses';
  const period: DateRange = {
    preset:
      params.get('period') === 'custom'
        ? 'custom'
        : Number(params.get('period') || 0),
    start: params.get('from') || '',
    end: params.get('to') || '',
  };
  const setPeriod = (v: DateRange) =>
    update({ period: String(v.preset), from: v.start, to: v.end });
  const [error, setError] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseBooking, setExpenseBooking] = useState(
    params.get('booking') ?? '',
  );
  const jobs = data.jobs ?? [];
  const selectedJob = expenseBooking.startsWith('job:')
    ? expenseBooking.slice(4)
    : '';
  const rows = data.expenses;
  const url =
    'billing?' +
    new URLSearchParams({
      view: 'expenses',
      tab,
      q: query,
      from: period.start,
      to: period.end,
    });
  const vouchers = (expense: Expense) =>
    expense.transactions.flatMap(({ voucherId }) =>
      data.documents.filter((doc) => doc.id === voucherId),
    );
  function close() {
    setAdd(false);
    setPay(undefined);
    setError('');
    if (params.has('booking') || params.has('new')) {
      const next = new URLSearchParams(params);
      next.delete('booking');
      next.delete('new');
      setParams(next, { replace: true });
    }
  }
  return (
    <>
      <Heading
        title="Expenses"
        eyebrow="Vendor costs only · Do not enter team reimbursements twice"
        actions={
          <>
            <FilterBar
              values={{
                period:
                  period.preset === 'custom' || !period.preset
                    ? ''
                    : String(period.preset),
                from: period.preset === 'custom' ? period.start : '',
                to: period.preset === 'custom' ? period.end : '',
              }}
              fields={[
                {
                  key: 'period',
                  clears: ['from', 'to'],
                  label: 'Reporting period',
                  empty: 'All dates',
                  options: periods
                    .slice(1)
                    .map(([label], i) => ({ value: String(i + 1), label })),
                },
                ...range().map((f) => ({ ...f, clears: ['period'] })),
              ]}
              onChange={(patch) => {
                if (patch.period) {
                  const preset = Number(patch.period);
                  const [, start, end] = periods[preset];
                  setPeriod({ preset, start, end });
                  return;
                }
                const start =
                  patch.from ??
                  (period.preset === 'custom' ? period.start : '');
                const end =
                  patch.to ?? (period.preset === 'custom' ? period.end : '');
                setPeriod(
                  start || end ? { preset: 'custom', start, end } : allDates,
                );
              }}
            />
            {(!scoped || grant?.export) && (
              <>
                <ExportPages<ExpensesPage>
                  url={scoped ? url + '&export=1' : url}
                  name="expenses"
                  head={[
                    'Vendor',
                    'Category',
                    'Date',
                    'Total',
                    'Paid',
                    'Payable',
                  ]}
                  read={(r) => ({
                    total: r.total,
                    rows: r.data.expenses.map((e) => [
                      e.vendor,
                      e.category,
                      e.date,
                      e.total,
                      expensesPaid(e),
                      e.total - expensesPaid(e),
                    ]),
                  })}
                />
              </>
            )}
            {canAdd && (
              <Button
                className="btn primary"
                disabled={recordsPending}
                onClick={() => setAdd(true)}
              >
                Add Expense
              </Button>
            )}
          </>
        }
      />
      {recordsPending ? (
        <LoadingCards label="Loading expense totals…" count={3} />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Metric
            title="Direct project costs"
            value={money((data.totals?.direct ?? 0) / 100)}
          />
          <Metric
            title="Studio Overhead"
            value={money((data.totals?.overhead ?? 0) / 100)}
          />
          <Metric
            title="Vendor Payables"
            value={money((data.totals?.due ?? 0) / 100)}
          />
        </div>
      )}
      <Panel>
        <Tabs
          values={[
            'All Expenses',
            'Booking Expenses',
            'Editing Expenses',
            'Vendor Payables',
            'Studio Overhead',
          ]}
          value={tab}
          onChange={(tab) => update({ tab })}
          label="Expense views"
        />
        <SearchBox
          label="Search expenses"
          value={query}
          onChange={setQuery}
          placeholder="Vendor, voucher or booking reference"
        />
        {recordsPending ? (
          <LoadingRows
            label="Loading expenses…"
            columns={['2fr', '1.5fr', '1fr', '1fr', '1fr', '1fr']}
            pagination
          />
        ) : (
          <Rows
            head={[
              'Vendor / Category',
              'Linked project',
              'Total Cost',
              'Paid',
              'Due',
              'Action',
            ]}
            filtered={period.preset !== 0 || tab !== 'All Expenses'}
            emptyLabel="No expenses recorded yet."
            rows={rows.map((e) => {
              const b = data.bookings.find((b) => b.id === e.bookingId);
              return [
                <>
                  {[e.vendor, e.category, e.reference]
                    .filter(Boolean)
                    .join(' · ')}
                  {vouchers(e).map((doc) =>
                    scoped ? (
                      <span key={doc.id} className="block text-xs text-muted">
                        {doc.number}
                      </span>
                    ) : (
                      <Link
                        key={doc.id}
                        className="block text-xs text-accent underline"
                        to={'/documents/' + doc.id}
                      >
                        {doc.number}
                      </Link>
                    ),
                  )}
                </>,
                scoped ? (
                  b ? (
                    data.clients.find((c) => c.id === b.clientId)?.name ||
                    'Booking'
                  ) : e.jobId ? (
                    jobs.find((j) => j.id === e.jobId)?.name || 'Editing job'
                  ) : (
                    'General Studio'
                  )
                ) : b ? (
                  <Link className="underline" to={'/bookings/' + b.id}>
                    {data.clients.find((c) => c.id === b.clientId)?.name}
                  </Link>
                ) : e.jobId ? (
                  <Link to={'/delivery/' + e.jobId}>
                    {jobs.find((j) => j.id === e.jobId)?.name || 'Editing job'}
                  </Link>
                ) : (
                  'General Studio'
                ),
                money(e.total),
                money(expensesPaid(e)),
                money(e.total - expensesPaid(e)),
                expensesPaid(e) < e.total ? (
                  !canPay ? (
                    'Payable'
                  ) : (
                    <Button className="btn" onClick={() => setPay(e)}>
                      Pay Vendor
                    </Button>
                  )
                ) : (
                  'Paid'
                ),
              ];
            })}
          />
        )}
      </Panel>
      {pager}
      {canAdd && add && !recordsPending && (
        <Dialog size="default" title="Add Expense" onClose={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const total = Number(f.get('total'));
              const date = String(f.get('date'));
              const vendor = String(f.get('vendor')).trim();
              if (!vendor || !Number.isFinite(total) || total <= 0) return;
              const result = await run({
                type: 'expense.create',
                reference: String(f.get('reference')).trim() || undefined,
                bookingId: selectedJob ? '' : expenseBooking,
                jobId: selectedJob || undefined,
                vendor,
                category: String(f.get('category')),
                total,
                date,
              });
              if (!result) return;
              close();
            }}
          >
            <Field label="Linked project">
              <FinanceOptions
                value={expenseBooking}
                expense
                change={setExpenseBooking}
              />
            </Field>
            <Field label="Receipt reference (optional)">
              <Input name="reference" maxLength={300} />
            </Field>
            <Field label="Vendor name">
              <Input required name="vendor" />
            </Field>
            <Field label="Category">
              <Select name="category">
                <Option>Freelancer Fee</Option>
                <Option>Album Printing</Option>
                <Option>Crew & Travel</Option>
                <Option>Rent</Option>
                <Option>Software</Option>
                <Option>Other</Option>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Total cost (₹)">
                <NumberInput
                  name="total"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  required
                  min={0.01}
                  decimals={2}
                />
              </Field>
              <Field label="Date">
                <DatePicker
                  name="date"
                  required

                  defaultValue={today()}
                />
              </Field>
            </div>
            <div className="finance-preview" aria-live="polite">
              <p>
                <span>Cost / vendor payable</span>
                <strong>{money(draftAmount(expenseAmount))}</strong>
              </p>
              <p className="text-sm text-muted">
                Client balance stays unchanged. Record vendor payments
                separately.
              </p>
            </div>
            <DialogActions>
              <Button className="btn primary">Save Expense</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {canPay && pay && (
        <Dialog title="Record Vendor Payment" onClose={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const amount = Number(f.get('amount'));
              if (
                !Number.isFinite(amount) ||
                amount <= 0 ||
                amount > pay.total - expensesPaid(pay)
              ) {
                setError('Enter a payment up to the vendor balance.');
                return;
              }
              const result = await run({
                type: 'expense.pay',
                id: pay.id,
                amount,
                date: String(f.get('date')),
              });
              if (!result) return;
              close();
            }}
          >
            <p>
              {pay.vendor} · {money(pay.total - expensesPaid(pay))} payable
            </p>
            <Field label="Amount (₹)">
              <NumberInput
                name="amount"
                required
                min={0.01}
                decimals={2}
                max={pay.total - expensesPaid(pay)}
              />
            </Field>
            <Field label="Date">
              <DatePicker name="date" required defaultValue={today()} />
            </Field>
            {error && <p role="alert">{error}</p>}
            <DialogActions>
              <Button className="btn primary">Save Vendor Payment</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
