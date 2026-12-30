import { ClientPicker } from '../../sales/sales';
import { useState, useRef, type FormEvent } from 'react';
import { studioRequest } from '../../../services/http/api';
import { businessDay } from '../../../utils/businessDay';
import { useQuery } from '../../../hooks/useQuery';
import { useAccount } from '../../auth/account';
import { dateLabel } from '../../../utils/dates';
import { toPaise } from '../../../utils/currency';
import { type PriceLine } from '../../../types/model';
import { Button, Input, Checkbox } from '../../../components/ui/controls/Fields';
import { Field, Dialog, DialogActions } from '../../../components/ui/ui';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import { Combobox, Select, Option, DatePicker } from '../../../components/ui/controls';
import type { Ledger, Action, Project } from '../billingTypes';
import { Totals } from './BillingTotals';
import { sum, remainingSplits, titles, price } from '../billingModel';

export function Edit({
  clients,
  ledger,
  action,
  close,
  done,
}: {
  clients: { id: string; name: string }[];
  ledger: Ledger;
  action: Action;
  close: () => void;
  done: (id?: string) => void;
}) {
  const { session } = useAccount();
  const { type, p, r } = action;
  const fullProject = p && 'pricing' in p ? p : undefined;
  const [client, setClient] = useState(
    action.client || p?.client || r?.client || '',
  );
  const [entered, amount] = useState(''),
    [values, set] = useState<Record<string, string>>({});
  const [pricing, change] = useState(fullProject?.pricing || 'Package'),
    [source, pick] = useState('');
  const [lines, update] = useState<PriceLine[]>(
    fullProject?.pricing === 'Items'
      ? fullProject.lines
      : fullProject?.outputs?.map((o) => ({
          label: o.name,
          unit: o.unit,
          units: o.quantity || 1,
          rate: 0,
          output: o.id,
        })) || [],
  );
  const [busy, save] = useState(false),
    [error, fail] = useState('');
  const token = useRef({ body: '', id: '' });
  const allocation =
    ledger.count !== undefined &&
    !!client &&
    (type === 'collect' || type === 'allocate');
  const context = useQuery<{ revision: number; projects: Project[] }>(
    allocation
      ? 'billing?view=allocation&who=' + encodeURIComponent(client)
      : '',
  );
  const changed =
    allocation && context.data && context.data.revision !== ledger.revision;
  const blocked = allocation && (context.loading || !!context.error || changed);
  const projects = (
    allocation
      ? blocked
        ? []
        : (context.data?.projects ?? [])
      : ledger.projects
  ).filter((x) => x.client === client);
  const eligible = projects.filter(
    (x) => x.agreed !== null && (!x.cancelled || x.settled),
  );
  const [selection, selectProject] = useState('');
  const [manual, setManual] = useState(false);
  const selected =
    p ??
    eligible.find((x) => x.id === selection) ??
    (!selection && eligible.length === 1 ? eligible[0] : undefined);
  const automatic = type === 'collect' && !manual && selected;
  const targets = projects
    .filter((x) => x.remaining > 0 && (!x.cancelled || x.settled))
    .flatMap((x) =>
      (x.milestones || [{ id: '', label: '', remaining: x.remaining }])
        .filter((m) => m.remaining > 0)
        .map((m) => ({ key: x.id + m.id, x, m })),
    );
  const balance =
    type === 'allocate' ? r!.available : toPaise(Number(entered) || 0);
  const amounts = automatic ? distribute(automatic, balance) : values;
  const allocations = targets
    .filter((t) => Number(amounts[t.key]) > 0)
    .map(({ key, x, m }) => ({
      project: x.id,
      milestone: m.id || undefined,
      invoice: x.invoice,
      paise: toPaise(Number(amounts[key])),
    }));
  const remainder = balance - sum(allocations.map((a) => a.paise));
  const choices = r
    ? remainingSplits(ledger, r).filter(
        (s) =>
          type !== 'release' ||
          projects.find((x) => x.id === s.project)?.kind === 'Editing',
      )
    : [];
  const revision = fullProject?.revisions?.find((x) => x.source === source);
  function distribute(project: Project, value: number) {
    let left = Math.min(value, project.remaining);
    const next: Record<string, string> = {};
    for (const t of targets.filter((t) => t.x.id === project.id)) {
      const applied = Math.min(t.m.remaining, left);
      if (applied > 0) next[t.key] = String(applied / 100);
      left -= applied;
    }
    return next;
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || blocked) return;
    const f = new FormData(e.currentTarget),
      v = (k: string) => String(f.get(k) || '').trim();
    const op = {
      type,
      project: p?.id,
      payment: r?.id,
      reason: v('reason') || undefined,
    };
    const paise = toPaise(Number(entered));
    let operation: object = op;
    switch (type) {
      case 'agreement':
        operation = {
          ...op,
          pricing,
          lines:
            pricing === 'Package'
              ? [{ label: v('label'), units: 1, rate: paise, unit: 'package' }]
              : lines.map((l, i) => ({
                  ...l,
                  label: v('label' + i),
                  unit: v('unit' + i),
                  units: Number(v('qty' + i)),
                  rate: toPaise(Number(v('rate' + i))),
                })),
        };
        break;
      case 'adjust':
        operation = {
          ...op,
          paise: revision?.paise ?? paise,
          source: source || undefined,
          discount: !source && v('kind') === 'Discount',
        };
        break;
      case 'draft':
        operation = { ...op, due: v('due') || undefined };
        break;
      case 'void':
        operation = { ...op, doc: p?.invoice };
        break;
      case 'settle':
        operation = { ...op, paise };
        break;
      case 'timing':
        operation = { ...op, milestone: v('milestone'), due: v('due') };
        break;
      case 'collect':
        operation = {
          type,
          paise,
          date: v('date'),
          mode: v('mode'),
          reference: v('reference'),
          note: v('note'),
          confirmDuplicate: f.has('duplicate'),
          autoProject: automatic ? automatic.id : undefined,
          splits: automatic ? [] : allocations,
        };
        break;
      case 'allocate':
        operation = { type, payment: r?.id, splits: allocations };
        break;
      case 'reverse':
      case 'release': {
        const t = choices[Number(v('split'))];
        operation = {
          ...op,
          project: t?.project,
          milestone: t?.milestone || undefined,
          paise,
          kind: v('kind') || undefined,
        };
        break;
      }
    }
    const body = JSON.stringify({ client, operation });
    if (body !== token.current.body)
      token.current = { body, id: crypto.randomUUID() };
    save(true);
    fail('');
    try {
      const result = await studioRequest<{ id?: string }>('billing', {
        operation,
        revision: ledger.revision,
        client,
        requestId: token.current.id,
      });
      done(type === 'void' ? undefined : result.id);
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Unable to save. Retry.');
      save(false);
    }
  }
  const input = (
    <Field
      label={type === 'settle' ? 'Final amount retained (₹)' : 'Amount (₹)'}
    >
      <NumberInput
        name="amount"
        decimals={2}
        min={['agreement', 'settle'].includes(type) ? 0 : 0.01}
        required
        value={entered}
        onChange={(e) => amount(e.target.value)}
      />
    </Field>
  );
  return (
    <Dialog
      size={type === 'agreement' ? 'wide' : 'default'}
      busy={busy}
      title={titles[type]}
      onClose={close}
    >
      <form
        className="grid min-w-0 gap-3 [overflow-wrap:anywhere]"
        onSubmit={submit}
      >
        {type === 'collect' && !action.client && !p ? (
          <Field label="Client">
            <ClientPicker
              purpose={session.role === 'custom' ? 'payments' : undefined}
              required
              label="Client"
              value={client}
              empty="Choose a client"
              onChange={(item) => {
                setClient(item?.id || '');
                selectProject('');
                setManual(false);
                set({});
              }}
            />
          </Field>
        ) : (
          <div className="rounded-md bg-surface-muted p-3">
            <strong>{clients.find((c) => c.id === client)?.name}</strong>
            <p>{p?.name || r?.number}</p>
            {p && (
              <p className="text-sm text-muted">
                Total {price(p.agreed)} · Received {price(p.paid)} · Remaining{' '}
                {price(p.remaining)}
              </p>
            )}
          </div>
        )}
        {type === 'agreement' && (
          <>
            <Field label="Pricing">
              <Select value={pricing} onValueChange={change}>
                <Option>Package</Option>
                <Option>Items</Option>
              </Select>
            </Field>
            {pricing === 'Package' ? (
              <>
                <Field label="Package description">
                  <Input name="label" required defaultValue={p?.name} />
                </Field>
                {input}
              </>
            ) : (
              <>
                {lines.map((l, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-2 items-end gap-2 border-b border-line pb-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                  >
                    <Field label="Service">
                      <Input
                        name={'label' + i}
                        required
                        defaultValue={l.label}
                      />
                    </Field>
                    <Field label="Unit">
                      <Input name={'unit' + i} required defaultValue={l.unit} />
                    </Field>
                    <Field label="Quantity">
                      <NumberInput
                        min={1}
                        required
                        name={'qty' + i}
                        defaultValue={l.units}
                      />
                    </Field>
                    <Field label="Rate (₹)">
                      <NumberInput
                        decimals={2}
                        required
                        name={'rate' + i}
                        defaultValue={l.rate / 100}
                      />
                    </Field>
                    {i === lines.length - 1 && (
                      <Button
                        type="button"
                        onClick={() => update(lines.slice(0, -1))}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  onClick={() =>
                    update([
                      ...lines,
                      { label: '', unit: 'item', units: 1, rate: 0 },
                    ])
                  }
                >
                  Add service
                </Button>
              </>
            )}
            <p className="text-sm text-muted">
              This replaces the base agreement. Approved adjustments remain
              separate.
            </p>
          </>
        )}
        {type === 'adjust' && (
          <>
            {!!fullProject?.revisions?.length && (
              <Field label="Revision">
                <Select value={source} onValueChange={pick}>
                  <Option value="">Manual adjustment</Option>
                  {fullProject.revisions.map((x) => (
                    <Option key={x.source} value={x.source}>
                      {x.label + ' · ' + price(x.paise)}
                    </Option>
                  ))}
                </Select>
              </Field>
            )}
            {revision ? (
              <strong>Additional charge · {price(revision.paise)}</strong>
            ) : (
              <>
                <Field label="Adjustment">
                  <Select name="kind" defaultValue="Additional charge">
                    <Option>Additional charge</Option>
                    <Option>Discount</Option>
                  </Select>
                </Field>
                {input}
              </>
            )}
          </>
        )}
        {type === 'draft' && (
          <Field label="Payment due date (optional)">
            <DatePicker name="due" defaultValue={fullProject?.draft?.due} />
          </Field>
        )}
        {(type === 'draft' || type === 'issue') && p && 'pricing' in p && (
          <>
            <p>
              {p.lines
                .map((l) => l.label + ' · ' + l.units + ' × ' + price(l.rate))
                .join(' / ')}
            </p>
            <Totals
              values={[
                ['Subtotal', p.subtotal],
                ['Additions', p.extra],
                ['Discounts', p.discount],
                ['Invoice total', p.agreed],
              ]}
            />
            {type === 'issue' && (
              <p>{p.draft?.reason} · Issue a permanent numbered snapshot?</p>
            )}
          </>
        )}
        {type === 'timing' && p && (
          <>
            <p className="text-sm text-muted">
              Change the collection date only. Agreed terms and amounts stay
              unchanged.
            </p>
            <Field label="Milestone">
              <Select
                name="milestone"
                required
                defaultValue={p.milestones?.find((m) => m.remaining > 0)?.id}
              >
                {p.milestones
                  ?.filter((m) => m.remaining > 0)
                  .map((m) => (
                    <Option key={m.id} value={m.id}>
                      {m.label} · {price(m.remaining)}
                    </Option>
                  ))}
              </Select>
            </Field>
            <Field label="Approved collection date">
              <DatePicker name="due" required />
            </Field>
          </>
        )}
        {type === 'collect' && client && !p && eligible.length > 0 && (
          <Field label="Apply payment to">
            <Combobox
              value={selected?.id ?? selection}
              required
              onValueChange={(id) => {
                selectProject(id);
                setManual(false);
                set({});
              }}
            >
              <Option value="">Select a project</Option>
              {eligible.map((x) => (
                <Option key={x.id} value={x.id}>
                  {x.name} · {price(x.remaining)} remaining
                </Option>
              ))}
              <Option value="credit">Client credit</Option>
            </Combobox>
          </Field>
        )}
        {type === 'collect' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {input}
            <Field label="Payment date">
              <DatePicker name="date" required defaultValue={businessDay()} />
            </Field>
            <Field label="Method">
              <Select name="mode" defaultValue="UPI">
                <Option>Cash</Option>
                <Option>UPI</Option>
                <Option>Bank Transfer</Option>
              </Select>
            </Field>
            <Field label="Transaction reference">
              <Input name="reference" maxLength={120} />
            </Field>
            <Field label="Notes">
              <Input name="note" maxLength={300} />
            </Field>
          </div>
        )}
        {['collect', 'allocate'].includes(type) && client && (
          <>
            {type === 'collect' && targets.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-muted">
                  {manual
                    ? 'Manual allocation'
                    : selected
                      ? 'Applied in schedule order'
                      : 'Client credit'}
                </span>
                <Button
                  type="button"
                  className="btn"
                  onClick={() => {
                    set(manual ? {} : amounts);
                    setManual(!manual);
                  }}
                >
                  {manual ? 'Use automatic allocation' : 'Allocate manually'}
                </Button>
              </div>
            )}
            {automatic && allocations.length > 0 && (
              <div className="grid gap-1 text-sm">
                {targets
                  .filter((t) => amounts[t.key])
                  .map(({ key, x, m }) => (
                    <div key={key} className="flex justify-between gap-2">
                      <span>{m.label || x.name}</span>
                      <strong>{price(toPaise(Number(amounts[key])))}</strong>
                    </div>
                  ))}
              </div>
            )}
            {(type === 'allocate' || manual) && (
              <>
                <strong>Allocate to projects</strong>
                {targets.map(({ x, m, key }) => (
                  <div
                    className="grid grid-cols-[1fr_110px] items-center gap-3 border-t border-line pt-2"
                    key={key}
                  >
                    <div>
                      {x.name} {m.label} {m.basis} {m.due}
                      <p className="text-xs text-muted">
                        {x.number || 'Unbilled'} · {price(m.remaining)}{' '}
                        remaining
                      </p>
                    </div>
                    <NumberInput
                      aria-label={'Allocate to ' + x.name + ' ' + m.label}
                      decimals={2}
                      placeholder="₹0"
                      max={m.remaining / 100}
                      value={values[key] || ''}
                      onChange={(e) =>
                        set({ ...values, [key]: e.target.value })
                      }
                    />
                  </div>
                ))}
              </>
            )}
            <p
              role="status"
              className={
                'rounded-md bg-surface-muted p-3 ' +
                (remainder < 0 ? 'text-danger' : '')
              }
            >
              {automatic && (
                <>
                  Balance after payment{' '}
                  {price(Math.max(0, automatic.remaining - balance))} ·{' '}
                </>
              )}
              {remainder < 0 ? 'Overallocated' : 'Client credit'}{' '}
              {price(Math.abs(remainder))}
            </p>
          </>
        )}
        {type === 'statement' && (
          <p>
            Issue a complete client statement through {dateLabel(businessDay())}
            . Screen filters do not limit this snapshot.
          </p>
        )}
        {type === 'settle' && (
          <>
            {input}
            <p>
              Confirm the final agreed value. Return excess funds to client
              credit or refund them first.
            </p>
          </>
        )}
        {type === 'void' && (
          <p>
            Void {p?.number}? The original stays on file. Payments stay
            allocated to this project.
          </p>
        )}
        {(type === 'reverse' || type === 'release') && (
          <>
            {type === 'reverse' &&
              (session.role === 'custom' ? (
                <input type="hidden" name="kind" value="Refund" />
              ) : (
                <Field label="Type">
                  <Select name="kind" defaultValue="Correction">
                    <Option>Correction</Option>
                    <Option>Refund</Option>
                  </Select>
                </Field>
              ))}
            <Field label="Original allocation">
              <Select
                name="split"
                required
                defaultValue={choices.length ? '0' : '-1'}
              >
                {choices.map((x, i) => (
                  <Option key={i} value={String(i)}>
                    {projects.find((t) => t.id === x.project)?.name +
                      ' · ' +
                      (projects
                        .find((t) => t.id === x.project)
                        ?.milestones?.find((m) => m.id === x.milestone)
                        ?.label || '') +
                      ' ' +
                      price(x.paise)}
                  </Option>
                ))}
                {type === 'reverse' && !!r?.available && (
                  <Option value="-1">
                    Client advance · {price(r.available)}
                  </Option>
                )}
              </Select>
            </Field>
            {input}
            <p>
              {type === 'release'
                ? 'Retain the funds as client credit. No cash leaves the studio.'
                : 'Record a negative entry linked to the original receipt. Enter a replacement payment separately if needed.'}
            </p>
          </>
        )}
        {[
          'agreement',
          'adjust',
          'settle',
          'draft',
          'void',
          'reverse',
          'release',
          'timing',
        ].includes(type) && (
          <Field
            label={
              type === 'draft'
                ? 'Invoice note'
                : 'Reason or agreement reference'
            }
          >
            <Input
              name="reason"
              key={source}
              defaultValue={
                revision?.label ||
                (type === 'draft' ? fullProject?.draft?.reason || p?.name : '')
              }
              required
              maxLength={300}
            />
          </Field>
        )}
        {error.startsWith('Similar payment') && (
          <label className="flex items-center gap-2">
            <Checkbox name="duplicate" required />
            This is a separate payment.
          </label>
        )}
        {error && (
          <p className="text-danger" role="alert">
            {error}
          </p>
        )}
        {blocked && (
          <p role="status">
            {changed
              ? 'Balances changed. Close and refresh before saving.'
              : context.error || 'Loading projects…'}
            {context.error && (
              <Button type="button" onClick={context.reload}>
                Retry
              </Button>
            )}
          </p>
        )}
        <DialogActions>
          <Button
            className={
              type === 'void' || type === 'reverse' ? 'btn' : 'btn primary'
            }
            destructive={type === 'void' || type === 'reverse'}
            disabled={
              busy ||
              !!blocked ||
              !client ||
              (type === 'collect' &&
                (remainder < 0 ||
                  (!manual &&
                    !selected &&
                    eligible.length > 0 &&
                    selection !== 'credit'))) ||
              (type === 'allocate' && (!allocations.length || remainder < 0))
            }
          >
            {busy ? 'Saving…' : titles[type]}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
