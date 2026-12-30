import { SkeletonLine } from '../../../components/ui/loading/LoadingSkeleton';
import { PersonalWork } from '../../assignments/components/PersonalWork';
import { useAccount } from '../../auth/account';
import { ContextIcon } from '../../../components/ui/ContextIcon';
import {
  Operations,
  BusinessActivity,
  useOperations,
} from '../../bookings/pages/Operations';
import { DashboardFinance } from '../../reports/pages/Reports';
import { businessDay as today } from '../../../utils/businessDay';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';

import { portfolioUrl } from '../../auth/pages/SignIn';
import { Link } from 'react-router-dom';
import { Action, Heading, StatusBadge } from '../../../components/ui/ui';
import { useStudio } from '../../../store/store';
import { dateLabel } from '../../../utils/dates';
import { money } from '../../../utils/currency';

export function Dashboard() {
  const { role } = useStudio();
  return role === 'custom' ? <ScopedDashboard /> : <FullDashboard />;
}

function ScopedDashboard() {
  const { data, recordsPending } = useStudio();
  const { session } = useAccount();
  const scope = session.access?.dashboard?.scope;
  const calendar = session.access?.calendar?.scope;
  const canOpenCalendar =
    calendar === 'all' || (calendar === 'assigned' && scope === 'assigned');
  return (
    <div className="crm-dashboard">
      <Heading eyebrow={dateLabel(today())} title="Studio overview" />
      <PersonalWork />
      {scope === 'all' && (
        <>
          <section className="crm-metrics" aria-label="Operational metrics">
            <div className="crm-metric" data-tone="blue">
              <ContextIcon icon="calendar" />
              <span className="crm-metric-label">Upcoming shoots</span>
              <strong>
                {recordsPending ? (
                  <SkeletonLine width="3rem" />
                ) : (
                  (data.metrics?.shoots ?? data.shoots.length)
                )}
              </strong>
            </div>
            {data.metrics?.due !== undefined && (
              <Link to="/enquiries" className="crm-metric" data-tone="sky">
                <ContextIcon icon="inbox" />
                <span className="crm-metric-label">Follow-ups due</span>
                <strong>{data.metrics.due}</strong>
              </Link>
            )}
          </section>
          {scope === 'all' && session.access?.['profit-loss']?.details && (
            <DashboardFinance />
          )}
        </>
      )}
      <section className="crm-activity" aria-label="Upcoming shoots">
        <div className="crm-operation">
          <header>
            <ContextIcon icon="calendar" tone="blue" />
            <h3>Upcoming shoots</h3>
            {canOpenCalendar && <Link to="/calendar">Calendar ↗</Link>}
          </header>
          {recordsPending ? (
            <p className="crm-empty" role="status">
              <span className="sr-only">Loading upcoming shoots…</span>
              <SkeletonLine width="10rem" />
            </p>
          ) : data.shoots.length ? (
            data.shoots.map((shoot) => (
              <div className="queue-link" key={shoot.id}>
                {canOpenCalendar ? (
                  <Link className="font-semibold" to={'/calendar/' + shoot.id}>
                    {shoot.name}
                  </Link>
                ) : (
                  <strong>{shoot.name}</strong>
                )}
                <span>
                  {dateLabel(shoot.date)}
                  {shoot.start && ' · ' + shoot.start}
                </span>
              </div>
            ))
          ) : (
            <p className="crm-empty">No upcoming shoots.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function FullDashboard() {
  const { session } = useAccount();
  const { data, role, recordsPending } = useStudio();
  const { shoots, leads: due, bookings: balanceBookings } = data;
  const queue = useOperations();
  const deliveries = queue.data?.deliveries || [];
  const { balances, received } = data.metrics ?? { balances: 0, received: 0 };
  const metrics = [
    {
      title: 'Upcoming shoots',
      value: data.metrics?.shoots ?? shoots.length,
      icon: 'calendar',
      to: '/calendar',
      tone: 'blue',
    },
    {
      title: 'Follow-ups due',
      value: data.metrics?.due ?? due.length,
      icon: 'inbox',
      to: '/enquiries',
      tone: due.some((lead) => lead.followup < today())
        ? 'red'
        : due.length
          ? 'amber'
          : 'sky',
    },
    {
      title: 'Received this month',
      value: money(received),
      icon: 'wallet',
      to: '/payments',
      tone: received < 0 ? 'red' : 'green',
    },
    {
      title: 'Booking balances',
      value: money(balances),
      icon: 'balance',
      to: '/payments',
      tone: 'slate',
    },
  ] as const;

  return (
    <div className="crm-dashboard">
      <Heading
        eyebrow={dateLabel(today())}
        title="Studio overview"
        actions={
          <Action to="/estimates/new" primary>
            New estimate
          </Action>
        }
      />
      <nav className="crm-commands" aria-label="Quick actions">
        <Link to="/enquiries" data-tone="sky">
          <ContextIcon icon="enquiry" />
          Open enquiries
        </Link>
        <Link to="/calendar" data-tone="blue">
          <ContextIcon icon="calendar" />
          Plan a shoot
        </Link>
        <Link to="/payments?new=1" data-tone="green">
          <ContextIcon icon="wallet" />
          Record payment
        </Link>
        {role === 'owner' && (
          <Link to="/media" data-tone="violet">
            <ContextIcon icon="photos" />
            Manage website photos
          </Link>
        )}
        <a href={portfolioUrl}>
          <ContextIcon icon="external" tone="slate" />
          Open public website
        </a>
      </nav>
      <section className="crm-metrics" aria-label="Business metrics">
        {metrics.map(({ title, value, icon, to, tone }) => (
          <Link to={to} key={title} className="crm-metric" data-tone={tone}>
            <ContextIcon icon={icon} />
            <span className="crm-metric-label">{title}</span>
            <strong>
              {recordsPending ? <SkeletonLine width="3rem" /> : value}
            </strong>
            <span className="crm-metric-arrow">
              <WorkspaceIcon name="arrow" />
            </span>
          </Link>
        ))}
      </section>
      {role === 'owner' && session.memberId && <PersonalWork />}
      {role === 'owner' && <DashboardFinance />}
      <Operations {...queue} />
      <div className="crm-work">
        <section className="crm-priority" aria-labelledby="crm-follow-ups">
          <header>
            <div>
              <h2 id="crm-follow-ups" className="studio-icon-heading">
                <ContextIcon icon="clock" tone="sky" />
                Follow-ups
              </h2>
              <p className="quiet">Enquiries due today or earlier</p>
            </div>
            <Action to="/enquiries">View enquiries</Action>
          </header>
          {recordsPending ? (
            <p className="crm-empty" role="status">
              <span className="sr-only">Loading follow-ups…</span>
              <SkeletonLine width="10rem" />
            </p>
          ) : due.length ? (
            <ul className="crm-followups">
              {[...due]
                .sort((a, b) => a.followup.localeCompare(b.followup))
                .slice(0, 5)
                .map((lead) => {
                  const name =
                    data.clients.find((client) => client.id === lead.clientId)
                      ?.name || 'Client';
                  const overdue = lead.followup < today();
                  return (
                    <li key={lead.id}>
                      <Link to={'/enquiries?lead=' + lead.id}>
                        <span className="crm-client-initial" aria-hidden="true">
                          {name[0]}
                        </span>
                        <span className="crm-client-name">
                          <strong>{name}</strong>
                          <small>{lead.source}</small>
                        </span>
                        {overdue ? (
                          <span className="text-right">
                            <StatusBadge>Overdue</StatusBadge>
                            <small className="block text-muted">
                              {dateLabel(lead.followup)}
                            </small>
                          </span>
                        ) : (
                          <span className="crm-due">Due today</span>
                        )}
                        <WorkspaceIcon name="arrow" />
                      </Link>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="crm-empty">No follow-ups due.</p>
          )}
        </section>
        <section className="crm-activity" aria-labelledby="crm-operations">
          <h2 id="crm-operations" className="studio-icon-heading">
            <ContextIcon icon="assignment" tone="cyan" />
            Schedule &amp; operations
          </h2>
          <div className="crm-operation">
            <header>
              <ContextIcon icon="calendar" tone="blue" />
              <h3>Upcoming shoots</h3>
              <Link to="/calendar">
                Calendar <span aria-hidden="true">↗</span>
              </Link>
            </header>
            {recordsPending ? (
              <p className="crm-empty" role="status">
                <span className="sr-only">Loading upcoming shoots…</span>
                <SkeletonLine width="10rem" />
              </p>
            ) : shoots.length ? (
              shoots.slice(0, 3).map((shoot) => (
                <Link
                  className="queue-link"
                  key={shoot.id}
                  to={'/calendar/' + shoot.id}
                >
                  <span>
                    <strong className="block">{shoot.name}</strong>
                    <small className="quiet">
                      {shoot.venue || 'Venue to confirm'}
                    </small>
                  </span>
                  <span className="text-right">
                    {dateLabel(shoot.date)}
                    {shoot.start && (
                      <small className="quiet block">{shoot.start}</small>
                    )}
                  </span>
                </Link>
              ))
            ) : (
              <p className="crm-empty">No upcoming shoots.</p>
            )}
          </div>
          <div className="crm-operation">
            <header>
              <ContextIcon icon="balance" tone="slate" />
              <h3>Booking balances</h3>
              <Link to="/payments?new=1">
                Record <span aria-hidden="true">↗</span>
              </Link>
            </header>
            {recordsPending ? (
              <p className="crm-empty" role="status">
                <span className="sr-only">Loading booking balances…</span>
                <SkeletonLine width="10rem" />
              </p>
            ) : balanceBookings.length ? (
              balanceBookings.slice(0, 3).map((booking) => (
                <Link
                  className="queue-link"
                  key={booking.id}
                  to={'/bookings/' + booking.id + '?tab=payments'}
                >
                  <span>
                    <strong className="block">
                      {
                        data.clients.find(
                          (client) => client.id === booking.clientId,
                        )?.name
                      }
                    </strong>
                    <small className="quiet">
                      {
                        data.documents.find(
                          (document) => document.id === booking.orderId,
                        )?.number
                      }
                    </small>
                  </span>
                  <strong className="tabular-nums">
                    {money((booking.duePaise ?? 0) / 100)}
                  </strong>
                </Link>
              ))
            ) : (
              <p className="crm-empty">All booking balances are settled.</p>
            )}
          </div>
          <div className="crm-operation">
            <header>
              <ContextIcon icon="clapperboard" tone="purple" />
              <h3>Editing &amp; delivery</h3>
              <Link to="/delivery">
                Queue <span aria-hidden="true">↗</span>
              </Link>
            </header>
            {queue.loading && !queue.data ? (
              <p className="crm-empty" role="status">
                <span className="sr-only">Loading editing jobs…</span>
                <SkeletonLine width="10rem" />
              </p>
            ) : deliveries.length ? (
              deliveries.slice(0, 3).map((d) => (
                <Link
                  className="queue-link"
                  key={d.id}
                  to={'/delivery/' + d.id}
                >
                  <span>
                    <strong className="block">{d.name}</strong>
                    <small className="quiet">{d.client}</small>
                  </span>
                  <StatusBadge>{d.stage}</StatusBadge>
                </Link>
              ))
            ) : (
              <p className="crm-empty">
                {queue.error ||
                  (queue.loading
                    ? 'Checking jobs…'
                    : 'No delivery work pending.')}
              </p>
            )}
          </div>
        </section>
      </div>
      {role === 'owner' && <BusinessActivity compact />}
    </div>
  );
}
