import { ClientPicker } from '../../sales/sales';
import { useRef, useState, type FormEvent } from 'react';
import { useAccount } from '../../auth/account';
import { studioRequest } from '../../../services/http/api';
import { businessDay } from '../../../utils/businessDay';
import { useQuery } from '../../../hooks/useQuery';
import { useStudio } from '../../../store/store';
import type { Schedule } from '../../workspace/work';
import { Field, Dialog, DialogActions } from '../../../components/ui/ui';
import { Input, Textarea, Button, Checkbox } from '../../../components/ui/controls/Fields';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import { Select, Combobox, Option, DatePicker } from '../../../components/ui/controls';
import { type Output, type Task, type Batch, type Job } from '../editingModel';
import { Scope } from './EditingScope';

export const titles = {
  details: 'Edit job',
  create: 'New Editing Job',
  add: 'Add deliverable',
  update: 'Edit deliverable',
  file: 'Add file link',
  assign: 'Assign editor',
  replace: 'Reassign work',
  release: 'Release work',
  submit: 'Submit work',
  accept: 'Accept work',
  return: 'Return for changes',
  review: 'Client review',
  revise: 'Request revision',
  approve: 'Record client approval',
  deliver: 'Record delivery',
  terms: 'Agreed price',
  state: 'Change job status',
  start: 'Start editing',
};

export type Mode = keyof typeof titles;

export type Context = { mode: Mode; o?: Output; a?: Task; b?: Batch };

export function EditDialog({
  mode,
  o,
  a,
  b,
  job,
  client,
  close,
  done,
}: Context & {
  job?: Job;
  client?: string;
  close: () => void;
  done: (id: string) => void;
}) {
  const { data, refresh, role } = useStudio();
  const { session } = useAccount();
  const custom = role === 'custom';
  const grant = session.access?.delivery;
  const canCreateClient = !custom || session.access?.clients?.create === true;
  const canCancel = !custom || grant?.cancel === true;
  const canPlan = !custom || grant?.plan === true;
  const [busy, save] = useState(false),
    [error, fail] = useState('');
  const [who, setWho] = useState(
    client ||
      job?.clientId ||
      (canCreateClient && !(data.hasClients ?? data.clients.length)
        ? 'new'
        : ''),
  );
  const [member, pick] = useState(''),
    [due, setDue] = useState(a?.editing.due || o?.due || job?.due || '');
  const [lines, setLines] = useState<(Output | undefined)[]>(
    job && mode === 'create' && job.outputs.length ? job.outputs : [undefined],
  );
  const token = useRef({ body: '', key: '' });
  const assigning = ['assign', 'replace', 'revise'].includes(mode);
  const schedule = useQuery<Schedule>(
    assigning && (!custom || session.access?.assignments?.scope === 'all')
      ? 'assignments/schedule?month=' + (due || businessDay()).slice(0, 7)
      : '',
  );
  const workload = useQuery<{ deadlines: string[]; total: number }>(
    member ? 'editing/workload/' + member : '',
  );
  const conflicts =
    schedule.data?.members
      .find((m) => m._id === member)
      ?.unavailable.some((t) => t.from <= due && t.to >= due) ||
    schedule.data?.items.some(
      (a) =>
        a.memberId === member &&
        a.intervals.some(
          (i) => i.report.slice(0, 10) <= due && i.end.slice(0, 10) >= due,
        ),
    );

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) || '').trim() || undefined;
    const num = (k: string) => (str(k) ? Number(str(k)) : undefined);
    function spec(p: string) {
      const s = (k: string) => str(p + k);
      return {
        service: s('service'),
        name: s('custom') || s('name') || s('service'),
        unit: s('unit') || 'items',
        quantity: num(p + 'quantity'),
        due: s('due'),
        start: s('start'),
        duration: s('duration'),
        size: s('size'),
        pages: num(p + 'pages'),
        instructions: s('instructions'),
        source: s('source'),
        reference: s('reference'),
      };
    }
    const proof = {
      approver: str('approver'),
      approvedOn: str('approvedOn'),
      method: str('method'),
    };
    const base = {
      type: mode,
      id: job?._id,
      revision: job?.revision,
      output: o?.id,
      batch: b?.id,
      task: a?._id,
    };
    let operation: object = base;
    switch (mode) {
      case 'create':
        operation = {
          type: mode,
          repeat: job?._id,
          clientId: who === 'new' ? undefined : who,
          client: str('client'),
          phone: str('phone'),
          name: str('name'),
          amount: num('amount'),
          due: str('due'),
          brief: str('brief'),
          external: str('external'),
          priority: str('priority'),
          outputs: lines.map((_, i) => spec(i + '.')),
        };
        break;
      case 'details':
        operation = {
          ...base,
          name: str('name'),
          due: str('due'),
          priority: str('priority'),
          brief: str('brief') || '',
          external: str('external') || '',
        };
        break;
      case 'add':
      case 'update':
        operation = { ...base, spec: spec('o.'), selected: num('selected') };
        break;
      case 'assign':
      case 'replace':
      case 'revise':
        operation = {
          ...base,
          member,
          due,
          quantity: num('quantity'),
          reason: str('reason'),
          charge: num('charge'),
          agreement: num('charge') !== undefined ? str('agreement') : undefined,
        };
        break;
      case 'start':
        break;
      case 'submit':
        operation = {
          ...base,
          quantity: num('quantity'),
          preview: str('preview'),
          notes: str('notes'),
        };
        break;
      case 'accept':
        operation = { ...base, quantity: num('quantity') };
        break;
      case 'return':
      case 'release':
      case 'state':
      case 'review':
        operation = {
          ...base,
          reason: str('reason'),
          state: str('state'),
          preview: str('preview'),
        };
        break;
      case 'terms':
        operation = { ...base, amount: num('amount') };
        break;
      case 'approve':
        operation = { ...base, ...proof };
        break;
      case 'deliver':
        operation = {
          ...base,
          recipient: str('recipient'),
          delivered: str('delivered'),
          offline: str('offline'),
          final: str('final'),
          approval: b?.approval ? undefined : proof,
        };
        break;
      case 'file':
        operation = {
          ...base,
          kind: str('kind'),
          url: str('url'),
          label: str('label'),
          received: str('received'),
          expiry: str('expiry'),
        };
        break;
    }
    const body = JSON.stringify(operation);
    if (token.current.body !== body)
      token.current = { body, key: crypto.randomUUID() };
    save(true);
    fail('');
    try {
      const result = await studioRequest<{ id: string }>('editing', {
        requestId: token.current.key,
        operation,
      });
      refresh();
      done(result.id);
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Save failed. Retry.');
      save(false);
    }
  }
  return (
    <Dialog
      title={mode === 'create' && job ? 'Repeat editing job' : titles[mode]}
      onClose={close}
      busy={busy}
      size={mode === 'create' ? 'wide' : 'default'}
    >
      <form
        className="grid min-w-0 gap-3 [overflow-wrap:anywhere]"
        onSubmit={submit}
      >
        {o && (
          <div className="rounded-md bg-surface-muted p-3">
            <strong>{o.name}</strong> ·{' '}
            {b
              ? b.quantity + ' ' + o.unit + ' · Version ' + b.version
              : a
                ? a.memberName + ' · ' + a.editing.quantity + ' ' + o.unit
                : o.free + ' ' + o.unit + ' unassigned'}
          </div>
        )}
        {mode === 'create' && (
          <>
            <div className="ed-fields">
              <Field label="Client or external studio">
                <ClientPicker
                  required
                  value={who}
                  label="Client or external studio"
                  empty="Select client"
                  create={canCreateClient ? () => setWho('new') : undefined}
                  onChange={(c) => setWho(c?.id || '')}
                />
              </Field>
              <Field label="Job name">
                <Input
                  required
                  name="name"
                  defaultValue={job?.name}
                  maxLength={160}
                />
              </Field>
              {who === 'new' && (
                <>
                  <Field label="Client or studio name">
                    <Input name="client" required />
                  </Field>
                  <Field label="Phone">
                    <Input name="phone" maxLength={40} />
                  </Field>
                </>
              )}
            </div>
            {lines.map((line, i) => (
              <fieldset
                key={i}
                className="min-w-0 rounded-md border border-line p-3"
              >
                <legend className="px-1 text-xs font-medium text-muted">
                  Deliverable {i + 1}
                </legend>
                <Scope prefix={i + '.'} o={line} repeat={!!job} />
              </fieldset>
            ))}
            <div className="actions">
              <Button
                type="button"
                onClick={() => setLines([...lines, undefined])}
              >
                Add deliverable
              </Button>
              {lines.length > 1 && (
                <Button
                  type="button"
                  onClick={() => setLines(lines.slice(0, -1))}
                >
                  Remove last
                </Button>
              )}
            </div>
            <div className="ed-fields">
              {!custom && (
                <Field label="Agreed client amount (₹)">
                  <NumberInput
                    decimals={2}
                    name="amount"
                    placeholder="Price pending"
                  />
                </Field>
              )}
              <Field label="Delivery deadline">
                <DatePicker name="due" />
              </Field>
            </div>
            <details>
              <summary className="cursor-pointer text-sm text-accent">
                Advanced details
              </summary>
              <div className="ed-fields my-3">
                <Field label="Priority">
                  <Select name="priority" defaultValue="Normal">
                    <Option>Normal</Option>
                    <Option>High</Option>
                  </Select>
                </Field>
                <Field label="External reference">
                  <Input name="external" />
                </Field>
              </div>
              <Field label="Internal brief">
                <Textarea name="brief" rows={2} />
              </Field>
            </details>
            {job && (
              <label className="flex items-center gap-2">
                <Checkbox required />I confirmed this client and the new scope.
                Pricing, dates and history start fresh.
              </label>
            )}
          </>
        )}
        {(mode === 'add' || mode === 'update') && (
          <Scope o={o} prefix="o." advanced />
        )}
        {mode === 'details' && job && (
          <>
            <Field label="Job name">
              <Input name="name" defaultValue={job.name} required />
            </Field>
            <Field label="Delivery deadline">
              <DatePicker name="due" defaultValue={job.due} />
            </Field>
            <Field label="Priority">
              <Select name="priority" defaultValue={job.priority}>
                <Option>Normal</Option>
                <Option>High</Option>
              </Select>
            </Field>
            <Field label="External reference">
              <Input name="external" defaultValue={job.external} />
            </Field>
            <Field label="Internal brief">
              <Textarea name="brief" defaultValue={job.brief} />
            </Field>
          </>
        )}
        {mode === 'update' &&
          o?.legacy &&
          (/album|photo/i.test(o.name + ' ' + o.service) ||
            o.legacy.selected > 0) && (
            <Field label="Selected photos">
              <NumberInput
                name="selected"
                defaultValue={o.selected ?? o.legacy.selected}
              />
            </Field>
          )}
        {mode === 'terms' && (
          <Field label="Agreed client amount (₹)">
            <NumberInput
              name="amount"
              required
              decimals={2}
              defaultValue={job?.amount ?? ''}
            />
          </Field>
        )}
        {mode === 'state' && (
          <Field label="Job status">
            <Select
              name="state"
              defaultValue={
                canPlan
                  ? job?.state === 'Active'
                    ? 'On hold'
                    : 'Active'
                  : 'Cancelled'
              }
            >
              {canPlan && (
                <Option>
                  {job?.state === 'Active' ? 'On hold' : 'Active'}
                </Option>
              )}
              {canCancel && !job?.bookingId && <Option>Cancelled</Option>}
            </Select>
          </Field>
        )}
        {mode === 'file' && (
          <>
            <Field label="File type">
              <Select name="kind" defaultValue="Source">
                {['Source', 'Reference', 'Preview', 'Final'].map((v) => (
                  <Option key={v}>{v}</Option>
                ))}
              </Select>
            </Field>
            <Field label="Label">
              <Input name="label" required />
            </Field>
            <Field label="HTTPS link">
              <Input name="url" type="url" required />
            </Field>
            <div className="ed-fields">
              <Field label="Received">
                <DatePicker
                  name="received"
                  defaultValue={businessDay()}
                  required
                />
              </Field>
              <Field label="Expires">
                <DatePicker name="expiry" />
              </Field>
            </div>
          </>
        )}
        {assigning && (
          <>
            <Field label="Editor">
              <Combobox required value={member} onValueChange={pick}>
                <Option value="">Select member</Option>
                {data.settings.team
                  .filter((m) => !m.inactive && m.id !== a?.memberId)
                  .map((m) => (
                    <Option value={m.id} key={m.id}>
                      {schedule.data?.members.find((p) => p._id === m.id)
                        ?.name || m.name}
                    </Option>
                  ))}
              </Combobox>
            </Field>
            <Field label="Assignment deadline">
              <DatePicker required value={due} onValueChange={setDue} />
            </Field>
            {member && (
              <div className="text-sm text-muted">
                {workload.loading
                  ? 'Checking workload…'
                  : workload.error ||
                    schedule.error || (
                      <>
                        {workload.data?.total} open assignments{' '}
                        {workload.data?.deadlines.includes(due) &&
                          '· Another deadline falls on this date.'}
                        {conflicts && (
                          <p className="text-accent">
                            Time off or a shoot falls on this deadline. Editing
                            dates are flexible.
                          </p>
                        )}
                      </>
                    )}
              </div>
            )}
            {mode === 'revise' && !custom && (
              <div className="ed-fields">
                <Field label="Revision charge (₹)">
                  <NumberInput
                    name="charge"
                    decimals={2}
                    placeholder="Optional"
                  />
                </Field>
                <Field label="Commercial status">
                  <Select defaultValue="Proposed" name="agreement">
                    <Option>Proposed</Option>
                    <Option>Agreed</Option>
                  </Select>
                </Field>
              </div>
            )}
          </>
        )}
        {['assign', 'accept', 'submit'].includes(mode) && (
          <Field label="Quantity">
            <NumberInput
              name="quantity"
              min={1}
              required
              defaultValue={
                mode === 'assign'
                  ? o?.free
                  : mode === 'accept'
                    ? a?.editing.submitted
                    : a && a.editing.quantity - a.editing.accepted
              }
            />
          </Field>
        )}
        {mode === 'start' && <p>Start work on this allocation?</p>}
        {(mode === 'submit' || mode === 'review') && (
          <Field label="Preview link">
            <Input name="preview" type="url" placeholder="https://" />
          </Field>
        )}
        {mode === 'submit' && (
          <Field label="Submission notes">
            <Textarea name="notes" rows={2} />
          </Field>
        )}
        {['replace', 'release', 'return', 'revise', 'review', 'state'].includes(
          mode,
        ) && (
          <Field
            label={
              mode === 'revise'
                ? 'Revision instructions'
                : mode === 'review'
                  ? 'Review feedback or sharing details'
                  : 'Reason'
            }
          >
            <Textarea required rows={3} name="reason" />
          </Field>
        )}
        {(mode === 'approve' || (mode === 'deliver' && !b?.approval)) && (
          <>
            <h3>Client approval</h3>
            <Field label="Approved by">
              <Input name="approver" required />
            </Field>
            <div className="ed-fields">
              <Field label="Approval date">
                <DatePicker
                  name="approvedOn"
                  defaultValue={businessDay()}
                  required
                />
              </Field>
              <Field label="Method">
                <Input
                  name="method"
                  placeholder="WhatsApp, call, email…"
                  required
                />
              </Field>
            </div>
          </>
        )}
        {mode === 'deliver' && (
          <>
            <div className="ed-fields">
              <Field label="Recipient">
                <Input name="recipient" defaultValue={job?.client} required />
              </Field>
              <Field label="Delivery date">
                <DatePicker
                  name="delivered"
                  defaultValue={businessDay()}
                  required
                />
              </Field>
            </div>
            <Field label="Final HTTPS link">
              <Input
                type="url"
                name="final"
                defaultValue={
                  o?.files
                    .slice()
                    .reverse()
                    .find((f) => f.kind === 'Final')?.url
                }
              />
            </Field>
            <Field label="Or document offline handoff">
              <Input name="offline" />
            </Field>
          </>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button
            disabled={
              busy || (role === 'editor' && !['submit', 'start'].includes(mode))
            }
            className="btn primary"
          >
            {busy
              ? 'Saving…'
              : mode === 'create'
                ? 'Create job'
                : mode === 'state' ||
                    mode === 'update' ||
                    mode === 'terms' ||
                    mode === 'details'
                  ? 'Save changes'
                  : titles[mode]}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
