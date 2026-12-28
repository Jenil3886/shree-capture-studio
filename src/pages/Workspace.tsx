import { ContextIcon } from '../components/ContextIcon';
import { Operations, BusinessActivity } from './Operations';
import { DashboardFinance } from './Reports';
import { useQuery } from '../data/directory';
import WorkspaceIcon from '../components/WorkspaceIcon';

import { portfolioUrl } from './SignIn';
import { Link } from 'react-router-dom';
import { Action, Heading, StatusBadge } from '../components/ui';
import { useStudio } from '../data/store';
import { allShoots, dateLabel, money, outstanding, today } from '../data/model';

export function Dashboard() {
  const { data, role } = useStudio();
  const shoots = allShoots(data)
    .filter((s) => s.date >= today())
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const due = data.leads.filter(
    (l) =>
      l.followup <= today() &&
      !data.quotes.some((q) => q.id === l.estimateId && q.bookingId),
  );
  const balances = data.bookings.reduce((a, b) => a + outstanding(data, b), 0);
  const currentMonth = today().slice(0, 7);
  const received = data.payments
    .filter((p) => p.date.startsWith(currentMonth))
    .reduce((a, p) => a + p.amount, 0);
  const queue = useQuery<{
    items: { name: string; client: string; id: string; stage: string }[];
  }>('editing?active=1');
  const deliveries = queue.data?.items || [];
  const balanceBookings = data.bookings
    .filter((b) => outstanding(data, b) > 0)
    .sort((a, b) => outstanding(data, b) - outstanding(data, a));
  const metrics = [
    {
      title: 'Upcoming shoots',
      value: shoots.length,
      icon: 'calendar',
      to: '/calendar',
      tone: 'blue',
    },
    {
      title: 'Follow-ups due',
      value: due.length,
      icon: 'clock',
      to: '/enquiries',
      tone: due.some((lead) => lead.followup < today()) ? 'red' : due.length ? 'amber' : 'sky',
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
            <strong>{value}</strong>
            <span className="crm-metric-arrow">
              <WorkspaceIcon name="arrow" />
            </span>
          </Link>
        ))}
      </section>
      {role === 'owner' && <DashboardFinance />}
      <Operations />
      <div className="crm-work">
        <section className="crm-priority" aria-labelledby="crm-follow-ups">
          <header>
            <div>
              <h2 id="crm-follow-ups" className="studio-icon-heading"><ContextIcon icon="clock" tone="sky" />Follow-ups</h2>
              <p className="quiet">Enquiries due today or earlier</p>
            </div>
            <Action to="/enquiries">View enquiries</Action>
          </header>
          {due.length ? (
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
                            <small className="block text-muted">{dateLabel(lead.followup)}</small>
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
          <h2 id="crm-operations" className="studio-icon-heading"><ContextIcon icon="assignment" tone="cyan" />Schedule &amp; operations</h2>
          <div className="crm-operation">
            <header>
              <ContextIcon icon="calendar" tone="blue" />
              <h3>Upcoming shoots</h3>
              <Link to="/calendar">
                Calendar <span aria-hidden="true">↗</span>
              </Link>
            </header>
            {shoots.length ? (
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
            {balanceBookings.length ? (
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
                    {money(outstanding(data, booking))}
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
            {deliveries.length ? (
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
