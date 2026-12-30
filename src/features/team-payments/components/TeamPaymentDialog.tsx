import { useAccount } from '../../auth/account';
import { MonthPicker } from '../../../components/ui/controls';
import { useState, useRef, type FormEvent } from 'react';
import { studioRequest } from '../../../services/http/api';
import { useQuery } from '../../../hooks/useQuery';
import { professions } from '../../team-members/professions';
import { toPaise } from '../../../utils/currency';
import { dateLabel } from '../../../utils/dates';
import { Dialog, DialogActions, Field } from '../../../components/ui/ui';
import { Button } from '../../../components/ui/controls/Fields';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import {
  type Ledger,
  actions,
  type Action,
  day,
  isTime,
  sum,
  label,
  price,
} from '../teamLedgerModel';

export const options = (values: string[]) =>
  [...new Set(values)].map((x) => <option key={x}>{x}</option>);

export function Modal(props: Parameters<typeof MemberModal>[0]) {
  const { action, ledger, close } = props;
  const member = action.member || action.r?.member || action.p?.member;
  const account = useQuery<Ledger>(
    member
      ? 'team-payments?view=member&member=' + encodeURIComponent(member)
      : '',
  );
  if (!member) return <MemberModal {...props} />;
  if (
    account.loading ||
    !account.data ||
    account.error ||
    account.data.version !== ledger.version
  )
    return (
      <Dialog title={actions[action.type]} onClose={close}>
        <p role="status">
          {account.loading
            ? 'Loading member balances…'
            : account.error || 'Balances changed. Close and refresh.'}
        </p>
        {account.error && <Button onClick={account.reload}>Retry</Button>}
      </Dialog>
    );
  return <MemberModal {...props} ledger={account.data} />;
}

function MemberModal({
  ledger: base,
  action,
  close,
  done,
}: {
  ledger: Ledger;
  action: Action;
  close: () => void;
  done: (doc?: string) => void;
}) {
  const { type, r, p, rate } = action;
  const [member, setMember] = useState(
    action.member || r?.member || p?.member || '',
  );
  const { session: actor } = useAccount();
  const lookup = type === 'pay' && !action.member && !r && !!member;
  const account = useQuery<Ledger>(
    lookup
      ? 'team-payments?view=member&member=' + encodeURIComponent(member)
      : '',
  );
  const stale = lookup && account.data && account.data.version !== base.version;
  const waiting = lookup && (account.loading || !!account.error || stale);
  const l =
    lookup && !waiting && account.data
      ? { ...account.data, members: base.members }
      : base;
  const person = l.members.find((m) => m.id === member);
  const models = l.units.filter(
    (u) =>
      !r ||
      (u === 'Booking'
        ? r.kind === 'booking' && !r.eventId
        : u === 'Function'
          ? r.kind !== 'editing'
          : u === 'Editing job' || l.units.slice(6, 13).includes(u)
            ? r.kind === 'editing'
            : true),
  );
  const defaults = l.rates
    .filter(
      (x) =>
        x.member === member && models.includes(x.unit) && x.effective <= day(),
    )
    .reverse()
    .sort((a, b) => b.effective.localeCompare(a.effective));
  const suggested = defaults.find(
    (x) => x.role.toLowerCase() === r?.role.toLowerCase(),
  );
  const initial = rate || r?.terms || suggested;
  const [unit, setUnit] = useState(initial?.unit || 'Assignment');
  const [value, setValue] = useState(initial ? String(initial.rate / 100) : '');
  const [service, setService] = useState(initial?.service || '');
  const [qty, setQty] = useState(String(r?.terms?.quantity || 1));
  const [kind, setKind] = useState(type === 'adjust' ? 'Extra' : 'Correction');
  const [amount, setAmount] = useState(type === 'close' ? '0' : '');
  const [parts, split] = useState<Record<string, string>>({});
  const [busy, save] = useState(false),
    [error, fail] = useState('');
  const token = useRef({ key: '', id: '' });
  const def = type === 'rate';
  const albums = unit === 'Album page' && /^albums?$/i.test(r?.unit || '');
  const qtyLocked = !albums && unit !== 'Shift' && !isTime(unit);
  const count = qtyLocked
    ? unit === 'Function' || l.units.slice(6, 13).includes(unit)
      ? r?.quantity || 1
      : 1
    : Number(qty);
  const payable = l.rows.filter((x) => x.member === member && x.due > 0);
  const lines = payable
    .filter((x) => Number(parts[x.id]) > 0)
    .map((x) => ({ assignment: x.id, amount: toPaise(Number(parts[x.id])) }));
  const balance = p?.available ?? toPaise(Number(amount));
  const left = balance - sum(lines.map((x) => x.amount));
  const reason = (
    <Field label="Reason">
      <input name="reason" required maxLength={300} />
    </Field>
  );
  const funds = (
    <Field
      label={
        type === 'close' ? 'Additional cancellation fee (₹)' : 'Amount (₹)'
      }
    >
      <NumberInput
        name="amount"
        decimals={2}
        required
        min={type === 'close' ? 0 : 0.01}
        value={amount}
        onChange={(e) => {
          setAmount(e.target.value);
          if (r)
            split({
              [r.id]: String(Math.min(r.due / 100, Number(e.target.value))),
            });
        }}
      />
    </Field>
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || waiting) return;
    const f = new FormData(event.currentTarget);
    const read = (k: string) => String(f.get(k) || '').trim();
    const reason = read('reason'),
      assignment = r?.id,
      source = p?.id,
      paise = toPaise(Number(amount)),
      rate = toPaise(Number(value));
    let operation: object;
    switch (type) {
      case 'basis':
        operation = { type, basis: read('basis'), reason };
        break;
      case 'rate':
        operation = {
          type,
          rate,
          role: read('role'),
          unit,
          service,
          effective: read('effective'),
        };
        break;
      case 'retire':
        operation = { type, source: action.rate?.id, reason };
        break;
      case 'terms':
        operation = {
          type,
          assignment,
          unit,
          quantity: count,
          rate,
          service,
          due: read('due') || undefined,
          reason,
          extra: f.has('extra'),
          propose: read('stage') === 'Proposed',
        };
        break;
      case 'exclude':
        operation = { type, assignment, coverage: read('coverage'), reason };
        break;
      case 'approve':
        operation = { type, assignment };
        break;
      case 'adjust':
        operation = {
          type,
          assignment,
          kind,
          amount: paise,
          category: read('category'),
          proof: read('proof'),
          checked: f.has('checked'),
          reason,
        };
        break;
      case 'close':
        operation = { type, assignment, fee: paise, reason };
        break;
      case 'pay':
        operation = {
          type,
          amount: paise,
          date: read('date'),
          mode: read('mode'),
          reference: read('reference'),
          note: read('note'),
          lines,
          advance: f.has('advance'),
          repeat: read('repeat'),
        };
        break;
      case 'apply':
        operation = { type, source, lines };
        break;
      case 'reverse':
        operation = {
          type,
          source,
          assignment: read('line') || undefined,
          amount: paise,
          kind,
          reason,
        };
        break;
      case 'salary':
        operation = {
          type: 'issue',
          kind: 'Salary slip',
          month: read('month'),
        };
        break;
      default:
        operation = { type: 'issue', source, kind: actions[type] };
    }
    const key = JSON.stringify({ member, operation });
    if (token.current.key !== key)
      token.current = { key, id: crypto.randomUUID() };
    save(true);
    fail('');
    try {
      const result = await studioRequest<{ id: string; document: boolean }>(
        'team-payments',
        { version: l.version, member, operation, requestId: token.current.id },
      );
      done(result.document ? result.id : undefined);
    } catch (e) {
      save(false);
      fail(e instanceof Error ? e.message : 'Unable to save.');
    }
  }
  return (
    <Dialog
      title={actions[type]}
      size={type === 'pay' || type === 'apply' ? 'wide' : 'default'}
      busy={busy}
      onClose={close}
    >
      <form
        onSubmit={submit}
        className="grid min-w-0 gap-3 [overflow-wrap:anywhere]"
      >
        {type === 'pay' && !action.member && !r ? (
          <Field label="Team member">
            <select
              required
              value={member}
              onChange={(e) => {
                setMember(e.target.value);
                split({});
              }}
            >
              <option value="">Select a member</option>
              {l.members
                .filter((m) => m.id !== actor.memberId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </Field>
        ) : (
          <div>
            <strong>{person?.name}</strong> · {person?.basis}
            {r && <p className="text-muted">{label(r)}</p>}
            {p && (
              <p>
                {p.number} · Net paid {price(p.net)}
              </p>
            )}
          </div>
        )}
        {type === 'salary' && (
          <Field label="Salary period">
            <MonthPicker
              name="month"
              required
              defaultValue={day().slice(0, 7)}
              max={day().slice(0, 7)}
            />
          </Field>
        )}
        {type === 'basis' && (
          <>
            <Field label="Payment basis">
              <select required name="basis" defaultValue={person?.basis}>
                <option value="">Choose basis</option>
                {options(l.arrangements)}
              </select>
            </Field>
            <p>
              Salary and partner coverage never create automatic fees. Existing
              agreements stay unchanged.
            </p>
            {reason}
          </>
        )}
        {type === 'retire' && (
          <>
            <p>
              Remove {rate?.role} · {price(rate!.rate)} from future suggestions?
              Existing agreements stay unchanged.
            </p>
            {reason}
          </>
        )}
        {(def || type === 'terms') && (
          <>
            {def ? (
              <Field label="Professional role">
                <input
                  name="role"
                  list="roles"
                  defaultValue={rate?.role}
                  required
                />
              </Field>
            ) : (
              defaults.length > 0 && (
                <Field label="Use a default rate">
                  <select
                    defaultValue={r?.terms ? '' : suggested?.id || ''}
                    onChange={(e) => {
                      const d = defaults.find((x) => x.id === e.target.value);
                      if (d) {
                        setUnit(d.unit);
                        setValue(String(d.rate / 100));
                        setService(d.service);
                      }
                    }}
                  >
                    <option value="">Custom terms</option>
                    {defaults.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.role} · {d.service} {price(d.rate)} / {d.unit} ·{' '}
                        {dateLabel(d.effective)}
                      </option>
                    ))}
                  </select>
                </Field>
              )
            )}
            <datalist id="roles">
              {options([
                ...(person?.roles || []),
                ...(person?.skills || []),
                ...professions,
                ...l.rows.filter((x) => x.member === member).map((x) => x.role),
              ])}
            </datalist>
            <Field label="Service description">
              <input
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder="Optional service or scope"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rate model">
                <select
                  value={unit}
                  onChange={(e) => {
                    setUnit(e.target.value);
                    setQty('1');
                  }}
                >
                  {options(models)}
                </select>
              </Field>
              <Field label="Rate (₹)">
                <NumberInput
                  decimals={2}
                  min={0.01}
                  required
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </Field>
              {def ? (
                <Field label="Effective from">
                  <input
                    type="date"
                    name="effective"
                    required
                    defaultValue={day()}
                  />
                </Field>
              ) : (
                <>
                  <Field
                    label={
                      albums
                        ? 'Total pages for ' + r?.quantity + ' albums'
                        : 'Quantity'
                    }
                  >
                    <NumberInput
                      key={unit}
                      decimals={isTime(unit) ? 2 : 0}
                      min={0.25}
                      required
                      readOnly={qtyLocked}
                      value={qtyLocked ? String(count) : qty}
                      onChange={(e) => setQty(e.target.value)}
                    />
                  </Field>
                  <Field label="Settlement due">
                    <input
                      name="due"
                      type="date"
                      defaultValue={r?.terms?.due}
                    />
                  </Field>
                  <Field label="Stage">
                    <select name="stage">
                      {options(
                        r?.terms && !r.terms.propose
                          ? ['Agreed']
                          : ['Agreed', 'Proposed'],
                      )}
                    </select>
                  </Field>
                  <div>
                    Commitment
                    <p className="text-lg font-semibold">
                      {price(count * toPaise(Number(value)))}
                    </p>
                  </div>
                </>
              )}
            </div>
            {!def && (
              <>
                <p className="text-sm text-muted">
                  {albums
                    ? 'Enter the total pages for equally sized albums. Earn pages with each accepted album.'
                    : unit === 'Editing job'
                      ? 'Covers this member’s current active non-revision assignments on this job. Earned when all are complete.'
                      : isTime(unit)
                        ? 'Agreed half-days or quarter-hours earn on full acceptance.'
                        : l.units.slice(6, 13).includes(unit) ||
                            unit === 'Function'
                          ? 'Earn per accepted unit. Verify the assigned unit matches the agreement.'
                          : 'Earn on full assignment acceptance.'}{' '}
                  Approval is separate.
                </p>
                {(['Core partner', 'Fixed salary'].includes(
                  person?.basis || '',
                ) ||
                  r?.batch) && (
                  <label>
                    <input name="extra" type="checkbox" required /> Authorize
                    this separate additional fee
                  </label>
                )}
                {reason}
              </>
            )}
          </>
        )}
        {type === 'exclude' && (
          <>
            <Field label="Coverage">
              <select name="coverage">
                {options([
                  ...(person?.basis === 'Fixed salary'
                    ? ['Salary covered']
                    : person?.basis === 'Core partner'
                      ? ['Partner covered']
                      : []),
                  'Unpaid by agreement',
                ])}
              </select>
            </Field>
            {reason}
          </>
        )}
        {type === 'approve' && (
          <p>
            Approve {price(r!.pending)} earned for settlement? This records no
            payment.
          </p>
        )}
        {type === 'close' && (
          <>
            <p>
              Keep {price(r!.earned)} earned, approve {price(r!.pending)}{' '}
              pending and release the unused commitment. Existing payments stay
              recorded.
            </p>
            {funds}
            {reason}
          </>
        )}
        {type === 'adjust' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Adjustment">
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {options(['Extra', 'Reimbursement', 'Reduction'])}
                </select>
              </Field>
              <Field label="Category">
                <select name="category">{options(l.categories)}</select>
              </Field>
            </div>
            {funds}
            {kind === 'Reimbursement' && (
              <>
                <Field label="Unique claim reference">
                  <input name="proof" required />
                </Field>
                <label>
                  <input name="checked" type="checkbox" required /> I checked
                  Expenses. This claim has not been recorded there.
                </label>
              </>
            )}
            {reason}
            <p>
              This approves the change immediately. No separate vendor expense
              will be created.
            </p>
          </>
        )}
        {type === 'pay' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {funds}
              <Field label="Payment date">
                <input
                  type="date"
                  name="date"
                  defaultValue={day()}
                  max={day()}
                  required
                />
              </Field>
              <Field label="Payment method">
                <select name="mode">
                  {options(['Cash', 'UPI', 'Bank Transfer'])}
                </select>
              </Field>
              <Field label="Transaction reference">
                <input name="reference" />
              </Field>
            </div>
            <Field label="Notes">
              <input name="note" />
            </Field>
            {l.payments.some(
              (x) => x.member === member && x.amount === balance,
            ) && (
              <Field label="Repeat reason (same date and method without reference)">
                <input name="repeat" />
              </Field>
            )}
          </>
        )}
        {(type === 'pay' || type === 'apply') && member && (
          <>
            <div className="flex justify-between">
              <h3>Approved payables</h3>
              <strong>{price(sum(payable.map((x) => x.due)))} due</strong>
            </div>
            <div className="grid max-h-64 gap-2 overflow-y-auto">
              {payable.map((x) => (
                <div
                  key={x.id}
                  className="grid grid-cols-[1fr_7rem] items-center gap-2 border-t border-line py-2"
                >
                  <div>
                    {label(x)}
                    <br />
                    <button
                      className="text-accent underline"
                      type="button"
                      onClick={() =>
                        split({
                          ...parts,
                          [x.id]: String(
                            Math.min(
                              x.due,
                              Math.max(
                                0,
                                left + toPaise(Number(parts[x.id] || 0)),
                              ),
                            ) / 100,
                          ),
                        })
                      }
                    >
                      Apply up to {price(x.due)}
                    </button>
                  </div>
                  <NumberInput
                    aria-label={'Allocate to ' + label(x)}
                    decimals={2}
                    max={x.due / 100}
                    placeholder="₹0"
                    value={parts[x.id] || ''}
                    onChange={(e) =>
                      split({ ...parts, [x.id]: e.target.value })
                    }
                  />
                </div>
              ))}
              {!payable.length && (
                <p>
                  No approved balance. Only an explicit advance is possible.
                </p>
              )}
            </div>
            <div className="rounded-lg bg-surface-muted p-3">
              Applied {price(balance - left)} ·{' '}
              {left < 0 ? 'Overallocated' : 'Remaining advance'}{' '}
              {price(Math.abs(left))}
              {type === 'pay' && left > 0 && (
                <label className="mt-2 block">
                  <input type="checkbox" required name="advance" /> Authorize{' '}
                  {price(left)} as an unallocated advance
                </label>
              )}
            </div>
          </>
        )}
        {type === 'reverse' && (
          <>
            <Field label="Correction type">
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {options([
                  'Correction',
                  'Refund',
                  ...(p!.allocations.length ? ['Release to advance'] : []),
                ])}
              </select>
            </Field>
            <Field label="Original allocation">
              <select name="line">
                {p!.allocations.map((a) => (
                  <option key={a.assignment} value={a.assignment}>
                    {label(l.rows.find((x) => x.id === a.assignment)!)} ·{' '}
                    {price(a.amount)}
                  </option>
                ))}
                {p!.available > 0 && kind !== 'Release to advance' && (
                  <option value="">Advance · {price(p!.available)}</option>
                )}
              </select>
            </Field>
            {funds}
            {reason}
            <p>
              {kind === 'Release to advance'
                ? 'The money remains with the member as an advance.'
                : 'This reduces net payments. The original voucher stays unchanged.'}
            </p>
          </>
        )}
        {['statement', 'summary', 'ack'].includes(type) && (
          <p>
            Issue a private snapshot for {person?.name}?{' '}
            {p
              ? 'Includes the original transfer details and current member balances.'
              : 'Includes the complete member account across all projects.'}
          </p>
        )}
        {waiting && (
          <p role="status">
            {stale
              ? 'Balances changed. Close and refresh.'
              : account.error || 'Loading member balances…'}
            {account.error && (
              <Button type="button" onClick={account.reload}>
                Retry
              </Button>
            )}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <DialogActions>
          <Button
            type="submit"
            className="btn primary"
            disabled={
              !!waiting ||
              busy ||
              left < 0 ||
              (type === 'apply' && !lines.length)
            }
          >
            {busy ? 'Saving…' : 'Confirm ' + actions[type].toLowerCase()}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
