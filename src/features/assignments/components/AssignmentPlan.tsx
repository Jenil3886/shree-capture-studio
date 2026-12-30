import {
  ProjectPicker,
  type Project,
} from '../../../components/forms/ProjectPicker';
import { useAccount } from '../../auth/account';
import { hasEventTimes, scheduleLabel } from '../../calendar/eventSchedule';
import { useState, type FormEvent } from 'react';
import { useStudio } from '../../../store/store';
import { businessDay } from '../../../utils/businessDay';
import { professions } from '../../team-members/professions';
import { useQuery } from '../../../hooks/useQuery';
import {
  slotLabel,
  covers,
  type Assignment,
  type Schedule,
} from '../../workspace/work';
import { dateLabel } from '../../../utils/dates';
import { Field, Dialog, DialogActions } from '../../../components/ui/ui';
import {
  Checkbox,
  Input,
  Button,
  Textarea,
} from '../../../components/ui/controls/Fields';
import { Option, Select, Combobox } from '../../../components/ui/controls';
import { type Context, type Mode } from '../assignmentViewModel';
import { useSave } from '../hooks/useAssignmentSave';
import { LoadProject } from './AssignmentProjectLoader';

export function Plan({
  item,
  scope,
  mode,
  close,
  done,
}: {
  item?: Assignment;
  scope?: Context;
  mode: Mode;
  close: () => void;
  done: (id: string) => void;
}) {
  const [selection, select] = useState<Project>();
  const { data } = useStudio();
  const [projectId, project] = useState(
    item?.scope.projectId || scope?.projectId || '',
  );
  const [eventId, event] = useState(
    item?.scope.eventId || scope?.eventId || '',
  );
  const [role, setRole] = useState(item?.role || '');
  const [memberId, member] = useState(
    mode === 'replace' ? '' : item?.memberId || '',
  );
  const [lead, setLead] = useState(String(item?.leadMinutes || 0));
  const existing = data.bookings.find((b) => b.id === projectId);
  const standalone = data.shoots.find((s) => s.id === projectId);
  const selected =
    mode === 'create'
      ? selection?.id === projectId
        ? selection
        : undefined
      : existing
        ? { kind: 'booking' as const, events: existing.events }
        : standalone
          ? { kind: 'shoot' as const, events: [standalone] }
          : selection;

  const events =
    selected?.events.filter((s) =>
      item ? covers(item, s.id) : !eventId || s.id === eventId,
    ) || [];
  const { data: schedule } = useQuery<Schedule>(
    'assignments/schedule?month=' +
      (events[0]?.date || businessDay()).slice(0, 7),
  );
  const candidate = schedule?.members.find((m) => m._id === memberId);
  const [accepted, accept] = useState<string[]>([]);
  const availability = useQuery<{ warning?: string; deadlines: string[] }>(
    memberId && selected && mode !== 'cancel' && mode !== 'return'
      ? 'assignments/availability?' +
          new URLSearchParams({
            memberId,
            role,
            lead,
            kind: selected.kind,
            projectId,
            ...(selected.kind === 'booking' && eventId && { eventId }),
            ...(item && { source: item._id }),
            ...{ accepted: accepted.join(',') },
          })
      : '',
  );
  const warning = availability.loading
    ? ''
    : availability.data?.warning || availability.error;

  const editing = mode === 'edit' || mode === 'create';
  const { session } = useAccount();
  const picking =
    ['assign', 'replace', 'create'].includes(mode) &&
    (session.role !== 'custom' || !!session.access?.assignments?.allocate);
  const { busy, error, save } = useSave();
  const title = {
    create: 'New assignment',
    assign: 'Fill vacancy',
    replace: 'Reassign work',
    cancel: 'Cancel assignment',
    edit: 'Edit plan',
    return: 'Return for changes',
    confirm: 'Confirm assignment',
  }[mode];
  const options = [
    ...new Set([
      ...professions,
      ...(schedule?.members.flatMap((m) => [...m.roles, ...(m.skills || [])]) ||
        []),
      ...(item ? [item.role] : []),
    ]),
  ];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const value = (k: string) => String(f.get(k) || '').trim();
    const change = { id: item?._id, revision: item?.revision };
    const brief = {
      role: item?.crewSource
        ? item.role
        : role === 'custom'
          ? value('custom')
          : role,
      leadMinutes: Number(lead),
      responsibilities: value('responsibilities'),
      notes: value('notes'),
    };
    const reason = value('reason') || undefined;
    if (mode === 'create' && selected)
      void save(
        {
          type: mode,
          ...brief,
          memberId: memberId || undefined,
          scope: {
            projectId,
            kind: selected.kind,
            eventId: (selected.kind === 'booking' && eventId) || undefined,
          },
        },
        done,
      );
    else if (mode === 'edit')
      void save({ type: mode, ...change, ...brief }, done);
    else if (mode === 'confirm' || mode === 'return')
      void save(
        {
          type: 'advance',
          ...change,
          status: mode === 'confirm' ? 'Confirmed' : 'In progress',
          compatible: f.has('compatible'),
          reason,
        },
        done,
      );
    else
      void save(
        {
          type: mode,
          ...change,
          memberId: picking ? memberId : undefined,
          reason,
          ...(mode === 'replace' && {
            accepted,
            compatible: f.has('compatible'),
          }),
        },
        done,
      );
  }
  return (
    <Dialog title={title} onClose={close} busy={busy} size="default">
      <form onSubmit={submit} className="grid gap-3 [overflow-wrap:anywhere]">
        {mode === 'create' ? (
          <>
            <Field label="Booking or standalone shoot">
              <ProjectPicker
                value={projectId}
                active
                onSelect={select}
                onValueChange={(v) => {
                  project(v);
                  event('');
                }}
              />
            </Field>
            {selected?.kind === 'booking' && (
              <Field label="Coverage">
                <Select value={eventId} onValueChange={event}>
                  <Option value="">Whole booking</Option>
                  {selected.events.map((s) => (
                    <Option key={s.id} value={s.id}>
                      {s.name + ' · ' + dateLabel(s.date)}
                    </Option>
                  ))}
                </Select>
              </Field>
            )}
          </>
        ) : (
          <p className="font-semibold">
            {item?.project} · {item?.role} · {item?.memberName || 'Unassigned'}
          </p>
        )}
        {events.length > 0 && (
          <div className="grid max-h-40 gap-2 overflow-auto rounded-md bg-surface-muted p-3 text-sm">
            {events.map((s) => (
              <div key={s.id}>
                <strong>{s.name}</strong> · {scheduleLabel(s)}
                {hasEventTimes(s) && ' IST'}
                <p className="text-xs text-muted">{s.venue || 'Venue TBC'}</p>
              </div>
            ))}
          </div>
        )}
        {mode !== 'create' && !existing && !standalone && projectId && (
          <LoadProject id={projectId} select={select} />
        )}
        {editing && item?.crewSource && <p>Role from estimate · {item.role}</p>}
        {editing && !item?.crewSource && (
          <>
            <Field label="Professional role">
              <Select required value={role} onValueChange={setRole}>
                <Option value="">Choose role</Option>
                {options.map((r) => (
                  <Option key={r} value={r}>
                    {r}
                  </Option>
                ))}
                <Option value="custom">Other role…</Option>
              </Select>
            </Field>
            {role === 'custom' && (
              <Field label="Custom role">
                <Input required name="custom" maxLength={64} />
              </Field>
            )}
          </>
        )}
        {picking && (
          <Field label="Team member">
            <Combobox
              value={memberId}
              required={mode !== 'create'}
              onValueChange={member}
            >
              <Option value="">
                {mode === 'create' ? 'Leave unassigned' : 'Choose member'}
              </Option>
              {data.settings.team
                .filter((m) => !m.inactive && m.id !== item?.memberId)
                .map((m) => {
                  const profile = schedule?.members.find((x) => x._id === m.id);
                  return (
                    <Option key={m.id} value={m.id}>
                      {profile && profile.name !== m.name
                        ? profile.name + ' · ' + m.name
                        : m.name}
                    </Option>
                  );
                })}
            </Combobox>
          </Field>
        )}
        {candidate && (
          <p className="text-xs text-muted">
            {[
              ...new Set([...candidate.roles, ...(candidate.skills || [])]),
            ].join(' · ')}
          </p>
        )}
        {mode === 'replace' &&
          item?.status === 'Submitted' &&
          item.memberId !== session.memberId &&
          item.intervals.length > 1 && (
            <fieldset className="grid gap-2">
              <legend>Accept completed functions for {item.memberName}</legend>
              {item.intervals.map((i) => (
                <label className="flex items-center gap-2" key={i.eventId}>
                  <Checkbox
                    checked={accepted.includes(i.eventId)}
                    onChange={(e) =>
                      accept(
                        e.target.checked
                          ? [...accepted, i.eventId]
                          : accepted.filter((id) => id !== i.eventId),
                      )
                    }
                  />
                  {i.name} · {slotLabel(i)}
                </label>
              ))}
              <p className="text-xs text-muted">
                Only unchecked functions move to the new member.
              </p>
            </fieldset>
          )}
        {warning && warning !== error && (
          <p className="text-accent" role="status">
            {warning}
          </p>
        )}
        {!availability.loading &&
          availability.data?.deadlines.map((d, i) => (
            <p key={i} className="text-accent">
              Editing deadline · {d} (flexible)
            </p>
          ))}
        {editing && (
          <>
            <Field
              label="Report early (minutes)"
              description="Applies to each covered function. Times follow the shoot schedule."
            >
              <Input
                type="number"
                min="0"
                max="1440"
                required
                value={lead}
                onChange={(e) => setLead(e.target.value)}
              />
            </Field>
            <Field label="Responsibilities">
              <Input
                name="responsibilities"
                maxLength={500}
                defaultValue={item?.responsibilities}
              />
            </Field>
            <Field label="Notes">
              <Textarea
                rows={2}
                maxLength={1000}
                name="notes"
                defaultValue={item?.notes}
              />
            </Field>
          </>
        )}
        {['cancel', 'replace', 'return'].includes(mode) && (
          <Field label="Reason">
            <Input name="reason" required maxLength={300} />
          </Field>
        )}
        {mode === 'confirm' && (
          <p>
            Confirm this reservation including reporting time. Other functions
            and time off cannot overlap.
          </p>
        )}
        {(mode === 'confirm' || mode === 'replace') &&
          (error || warning || '').includes('compatible roles') && (
            <label className="flex items-center gap-2">
              <Checkbox name="compatible" required />I confirm these roles are
              compatible at this function.
            </label>
          )}
        {mode === 'create' && (
          <p className="text-xs text-muted">
            {memberId
              ? 'Save as a plan, then confirm to reserve time.'
              : 'A vacancy records staffing needs without reserving a person.'}
          </p>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button
            className="btn primary"
            disabled={busy || (mode === 'create' && !selected)}
          >
            {busy
              ? 'Saving…'
              : mode === 'create'
                ? memberId
                  ? 'Save plan'
                  : 'Create vacancy'
                : mode === 'edit'
                  ? 'Save changes'
                  : title}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
