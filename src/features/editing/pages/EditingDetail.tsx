import { hasNativeAccess } from '../../iam/accessRoles';
import { PageTitle } from '../../../components/ui/ContextIcon';
import { BookingOperations } from '../../bookings/pages/BookingOperations';
import { ProjectProfit } from '../../reports/pages/Reports';
import TeamPayments from '../../team-payments/pages/TeamPayments';
import { useState } from 'react';
import {
  Link,
  useNavigate,
  useLocation,
  useSearchParams,
  useParams,
} from 'react-router-dom';
import { useAccount } from '../../auth/account';
import { useQuery } from '../../../hooks/useQuery';
import { useStudio } from '../../../store/store';
import { money } from '../../../utils/currency';
import { dateLabel } from '../../../utils/dates';
import { Panel, StatusBadge } from '../../../components/ui/ui';
import { Button } from '../../../components/ui/controls/Fields';
import { Billing } from '../../finance/pages/Billing';
import {
  dates,
  type Job,
  tabs,
  type Output,
  type Task,
  type Batch,
  live,
} from '../editingModel';
import {
  EditDialog,
  type Context,
  type Mode,
  titles,
} from '../components/EditingDialog';
import { FileLink } from '../components/EditingFileLink';
import { Loading, Progress } from '../components/EditingFeedback';

export function EditingDetail() {
  const { state } = useLocation();
  const { id } = useParams(),
    nav = useNavigate(),
    { role } = useStudio();
  const { data: j, error, reload, loading } = useQuery<Job>('editing/' + id);
  const [params, set] = useSearchParams();
  const [modal, open] = useState<Context>();
  const { session } = useAccount();
  const custom = role === 'custom';
  const grant = session.access?.delivery;
  const editor = role === 'editor' || (custom && grant?.scope !== 'all');
  const canEdit = !custom || grant?.edit === true;
  const canCreate =
    !custom || (grant?.create && session.access?.clients?.scope === 'all');
  const requestedTab = params.get('tab') || tabs[0];
  const tab =
    (editor && !tabs.slice(0, 4).some((value) => value === requestedTab)) ||
    (custom && ['Billing', 'Team costs'].includes(requestedTab))
      ? tabs[0]
      : requestedTab;
  if (!j || j._id !== id || error)
    return <Loading error={error} reload={reload} />;
  const canOpen = (path: string) =>
    !custom || hasNativeAccess(session.access, path);
  const agreement =
    j.booking?.estimateId && j.booking.version
      ? { estimateId: j.booking.estimateId, version: j.booking.version }
      : undefined;
  const active =
    j.state === 'Active' && (!j.bookingId || j.booking?.status === 'Confirmed');
  const action = (
    mode: Mode,
    o?: Output,
    a?: Task,
    b?: Batch,
    primary = false,
  ) => {
    const mine = !!session.memberId && a?.memberId === session.memberId;
    if (session.memberId && !mine && ['start', 'submit'].includes(mode))
      return null;
    if (mine && ['accept', 'return'].includes(mode)) return null;
    if (
      b &&
      (mode === 'approve' || (mode === 'deliver' && !b.approval)) &&
      j.tasks.some(
        (t) =>
          session.memberId &&
          t.memberId === session.memberId &&
          (t._id === b.task || t.editing.batch === b.id),
      )
    )
      return null;
    if (custom) {
      const allowed = {
        create: canCreate,
        details: grant?.plan,
        add: grant?.plan,
        update: grant?.plan,
        file: grant?.plan,
        assign: grant?.allocate,
        replace: grant?.allocate,
        release: grant?.allocate,
        start: canEdit && mine,
        submit: canEdit && mine,
        accept: grant?.approve,
        return: grant?.approve,
        review: grant?.approve,
        approve: grant?.approve,
        revise: grant?.approve && grant.allocate,
        deliver: grant?.deliver && (!!b?.approval || grant.approve),
        terms: false,
        state: grant?.plan || (grant?.cancel && !j.bookingId),
      };
      if (!allowed[mode]) return null;
    }
    return (
      <Button
        disabled={loading}
        className={primary ? 'btn primary' : 'btn'}
        onClick={() => open({ mode, o, a, b })}
      >
        {titles[mode]}
      </Button>
    );
  };
  const go = (tab: string) => set({ tab });
  const history = (batch?: string) =>
    [...j.history]
      .reverse()
      .filter((h) => !batch || h.batch === batch)
      .map((h, i) => (
        <div className="grid gap-1 border-l-2 border-line pl-3 text-sm" key={i}>
          <strong>{h.message}</strong>
          {h.charge != null && (
            <span>
              {h.agreement} · {money(h.charge)} · Unposted
            </span>
          )}
          {h.details?.preview && (
            <FileLink url={h.details.preview} label="Earlier preview" />
          )}
          <small className="text-muted">
            {h.version ? 'Version ' + h.version + ' · ' : ''}
            {h.actor} ·{' '}
            {new Date(h.at).toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
            })}{' '}
            IST
          </small>
        </div>
      ));
  return (
    <div className="ed stack">
      {modal && (
        <EditDialog
          {...modal}
          job={j}
          close={() => open(undefined)}
          done={(key) => {
            open(undefined);
            if (key !== id) nav('/delivery/' + key);
            else reload();
          }}
        />
      )}
      {state?.assignmentQuery !== undefined && canOpen('/assignments') ? (
        <Link
          className="text-accent"
          to={{ pathname: '/assignments', search: state.assignmentQuery }}
        >
          ← Work Assignments
        </Link>
      ) : (
        <Link
          className="text-accent"
          to={{ pathname: '/delivery', search: state?.editingQuery || '' }}
        >
          ← Editing &amp; Delivery
        </Link>
      )}
      {agreement && (
        <BookingOperations
          quoteId={agreement.estimateId}
          version={agreement.version}
          editing
          changed={reload}
        />
      )}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            {j.ref} ·{' '}
            {editor
              ? 'Assigned work'
              : j.bookingId
                ? 'Booking-based'
                : 'Standalone'}{' '}
            <StatusBadge>{j.stage}</StatusBadge>
          </div>
          <PageTitle icon="clapperboard">{j.name}</PageTitle>
        </div>
        {!editor && (
          <div className="actions">
            {canCreate && (
              <Button onClick={() => open({ mode: 'create' })}>
                Duplicate scope
              </Button>
            )}
            {j.stage !== 'Delivered' &&
              j.state !== 'Cancelled' &&
              action('state')}
            {!agreement &&
              active &&
              action('add', undefined, undefined, undefined, true)}
          </div>
        )}
      </header>
      <div className="ed-tabs">
        {tabs
          .filter(
            (_, i) =>
              (!editor || i < 4) &&
              (!j.bookingId || i !== 7) &&
              (i !== 8 || role === 'owner') &&
              (!custom || i !== 7),
          )
          .map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
              {t}
            </button>
          ))}
      </div>
      {tab === tabs[0] && (
        <div className="grid items-start gap-3 lg:grid-cols-[1.6fr_1fr]">
          <Panel title="Production progress">
            {j.outputs.length ? (
              j.outputs.map((o) => (
                <button
                  key={o.id}
                  className="ed-line text-left hover:text-accent"
                  onClick={() => go(tabs[1])}
                >
                  <div>
                    <strong>{o.name}</strong>
                    <p className="text-sm text-muted">
                      {o.service} · {dates(o.due || j.due)}
                    </p>
                  </div>
                  <Progress value={o.completed} total={o.quantity} />
                  <StatusBadge>{o.stage}</StatusBadge>
                </button>
              ))
            ) : (
              <p>Add the first deliverable to begin.</p>
            )}
            <div className="actions">
              <Button onClick={() => go(tabs[2])}>
                Assignments ({j.tasks.filter(live).length}) →
              </Button>
              {!editor && (
                <Button onClick={() => go(tabs[4])}>Review batches →</Button>
              )}
            </div>
          </Panel>
          <Panel
            title="Job details"
            action={!editor && active && action('details')}
          >
            {!editor &&
              (canOpen('/clients/' + j.clientId) ? (
                <Link
                  className="font-medium text-accent"
                  to={'/clients/' + j.clientId}
                >
                  {j.client} ↗
                </Link>
              ) : (
                <strong>{j.client}</strong>
              ))}
            <p className={j.overdue ? 'text-danger' : ''}>
              Next due · {dates(j.nextDue)} {j.overdue && '· Overdue'}
            </p>
            <p className="text-muted">
              {j.priority} priority · Received {dates(j.created)}
            </p>
            {j.external && <p>Reference · {j.external}</p>}
            {j.brief && <p className="whitespace-pre-wrap">{j.brief}</p>}
            {!editor &&
              (j.bookingId ? (
                canOpen('/bookings/' + j.bookingId) ? (
                  <Link className="text-accent" to={'/bookings/' + j.bookingId}>
                    Included in booking · View contract ↗
                  </Link>
                ) : (
                  <p>Included in booking</p>
                )
              ) : (
                !custom && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <strong>
                      {j.amount == null ? 'Price pending' : money(j.amount)}
                    </strong>
                    <Button onClick={() => go('Billing')}>
                      Billing &amp; payments
                    </Button>
                  </div>
                )
              ))}
          </Panel>
        </div>
      )}
      {tab === tabs[6] && !editor && (
        <Panel title="Activity History">
          {history()}
          {!j.history.length && (
            <p>
              No editing changes recorded. Original history stays on the
              booking.
            </p>
          )}
        </Panel>
      )}
      {tab === 'Team costs' && role === 'owner' && (
        <TeamPayments project={j._id}>
          <ProjectProfit id={j.bookingId || j._id} />
        </TeamPayments>
      )}
      {tab !== 'Team costs' &&
        tab !== 'Billing' &&
        tab !== tabs[0] &&
        tab !== tabs[6] &&
        !j.outputs.length && <p className="panel">No deliverables yet.</p>}
      {tab === 'Billing' && !editor && !j.bookingId && <Billing job={j._id} />}
      {tab !== 'Team costs' &&
        tab !== 'Billing' &&
        tab !== tabs[0] &&
        tab !== tabs[6] &&
        j.outputs.map((o) => {
          const tasks = j.tasks.filter((a) => a.scope.eventId === o.id);
          const can = active && o.stage !== 'Delivered';
          return (
            <Panel
              key={o.id}
              title={o.name}
              action={<StatusBadge>{o.stage}</StatusBadge>}
            >
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <span>{o.service}</span>
                <span>
                  {o.quantity
                    ? o.completed +
                      ' / ' +
                      o.quantity +
                      ' ' +
                      o.unit +
                      ' accepted · ' +
                      (o.quantity - o.completed) +
                      ' remaining'
                    : 'Confirm quantity before assigning'}
                </span>
                {!editor && <span>{o.delivered} delivered</span>}
                <span>
                  {o.start ? dateLabel(o.start) + ' → ' : ''}
                  {dates(o.due || j.due)}
                </span>
              </div>
              {(tab === tabs[1] || tab === tabs[2]) && (
                <>
                  {o.instructions && (
                    <p className="whitespace-pre-wrap">{o.instructions}</p>
                  )}
                  {[o.duration, o.size, o.pages && o.pages + ' pages']
                    .filter(Boolean)
                    .join(' · ')}
                  {o.legacy && (
                    <p className="text-sm text-muted">
                      Original booking · {o.legacy.stage} ·{' '}
                      {o.selected ?? o.legacy.selected} selections{' '}
                      {o.legacy.owner &&
                        '· ' + o.legacy.owner + ' (historical name only)'}
                    </p>
                  )}
                  {!editor && can && (
                    <div className="actions">
                      {!agreement &&
                        !o.batches.length &&
                        (tab === tabs[1] || !o.quantity) &&
                        action('update', o)}
                      {!!o.free && (
                        <>
                          {action('assign', o, undefined, undefined, true)}
                          <span className="text-muted">
                            {o.free} unassigned
                          </span>
                        </>
                      )}
                    </div>
                  )}
                  {tab === tabs[1] && (
                    <div className="actions">
                      <Button onClick={() => go(tabs[2])}>
                        {tasks.length} assignments →
                      </Button>
                      <Button onClick={() => go(tabs[3])}>
                        Files ({o.files.length}) →
                      </Button>
                    </div>
                  )}
                  {tab === tabs[2] &&
                    tasks.map((a) => (
                      <div
                        key={a._id}
                        className="grid gap-2 border-t border-line pt-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong>
                              {editor ? (
                                'My work'
                              ) : canOpen('/team-members/' + a.memberId) ? (
                                <Link
                                  className="text-accent"
                                  to={'/team-members/' + a.memberId}
                                >
                                  {a.memberName} ↗
                                </Link>
                              ) : (
                                a.memberName
                              )}{' '}
                              · {a.editing.batch ? 'Revision' : 'Editing'} ·{' '}
                              {a.editing.accepted} / {a.editing.quantity}{' '}
                              accepted · {a.editing.submitted} pending review
                            </strong>
                            <p className="text-sm text-muted">
                              Due {dates(a.editing.due)}
                            </p>
                          </div>
                          <StatusBadge>{a.status}</StatusBadge>
                        </div>
                        {a.responsibilities &&
                          a.responsibilities !== o.instructions && (
                            <p>{a.responsibilities}</p>
                          )}
                        {a.editing.preview && (
                          <FileLink
                            url={a.editing.preview}
                            label="Submission"
                          />
                        )}
                        {can && live(a) && (
                          <div className="actions">
                            {a.status === 'Confirmed' && action('start', o, a)}
                            {a.status === 'Submitted' ? (
                              !editor && (
                                <>
                                  {action('accept', o, a, undefined, true)}
                                  {action('return', o, a)}
                                </>
                              )
                            ) : (
                              <>
                                {action('submit', o, a, undefined, true)}
                                {!editor && (
                                  <>
                                    {action('replace', o, a)}
                                    {!a.editing.batch &&
                                      action('release', o, a)}
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                </>
              )}
              {tab === tabs[3] && (
                <>
                  {!editor && can && <div>{action('file', o)}</div>}
                  {!o.files.length && (
                    <p className="text-muted">No files shared yet.</p>
                  )}
                  {o.files.map((f, i) => (
                    <div key={i} className="border-t border-line pt-2">
                      <small className="text-muted">
                        {f.kind} · Received {dates(f.received)}{' '}
                        {f.expiry && ' · Expires ' + dates(f.expiry)}
                      </small>
                      <FileLink
                        url={f.url}
                        label={f.label}
                        share={!editor && ['Preview', 'Final'].includes(f.kind)}
                      />
                    </div>
                  ))}
                </>
              )}
              {!editor && (tab === tabs[4] || tab === tabs[5]) && (
                <>
                  {!o.batches.length && (
                    <p className="text-muted">
                      {o.stage === 'Delivered'
                        ? 'Previously delivered through the booking.'
                        : 'Accept submitted quantities in Assignments to create a batch.'}
                    </p>
                  )}
                  {o.batches.map((b, i) => (
                    <div
                      className="grid gap-2 border-t border-line pt-3"
                      key={b.id}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>
                          Batch {i + 1} · {b.quantity} {o.unit} · Version{' '}
                          {b.version}
                        </strong>
                        <StatusBadge>{b.stage}</StatusBadge>
                      </div>
                      {b.preview && (
                        <FileLink url={b.preview} label="Preview" share />
                      )}
                      {b.approval && (
                        <p>
                          Approved by {b.approval.approver} ·{' '}
                          {dates(b.approval.approvedOn)} · {b.approval.method}
                        </p>
                      )}
                      {b.delivery && (
                        <div>
                          Delivered to {b.delivery.recipient} ·{' '}
                          {dates(b.delivery.delivered)}
                          {b.delivery.offline && ' · ' + b.delivery.offline}
                          {b.delivery.final && (
                            <FileLink
                              url={b.delivery.final}
                              label="Final delivery"
                              share
                            />
                          )}
                        </div>
                      )}
                      {can &&
                        !b.delivery &&
                        b.stage !== 'Revision required' && (
                          <div className="actions">
                            {tab === tabs[4] ? (
                              <>
                                {!b.approval && (
                                  <>
                                    {action('review', o, undefined, b)}
                                    {action('approve', o, undefined, b, true)}
                                  </>
                                )}
                                {action('revise', o, undefined, b)}
                              </>
                            ) : (
                              action('deliver', o, undefined, b, true)
                            )}
                          </div>
                        )}
                      {tab === tabs[4] && (
                        <details>
                          <summary className="cursor-pointer text-accent">
                            Review history
                          </summary>
                          <div className="mt-2 grid gap-2">{history(b.id)}</div>
                        </details>
                      )}
                    </div>
                  ))}
                </>
              )}
            </Panel>
          );
        })}
    </div>
  );
}
