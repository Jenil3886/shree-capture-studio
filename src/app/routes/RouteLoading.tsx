import { useContext } from 'react';
import { AccountContext } from '../../features/auth/account';
import { DashboardSkeleton } from '../../features/workspace/components/DashboardSkeleton';
import { useLocation } from 'react-router-dom';
import {
  LoadingCalendar,
  LoadingCards,
  LoadingProfile,
  LoadingRows,
} from '../../components/ui/loading/LoadingSkeleton';
import { Heading } from '../../components/ui/ui';
import './route-loading.css';

const routes: Record<
  string,
  {
    title: string;
    view?: 'finance' | 'calendar' | 'profile' | 'cards';
    columns?: string[];
  }
> = {
  dashboard: { title: 'Studio overview' },
  enquiries: {
    title: 'Enquiries & Follow-ups',
    columns: ['2fr', '1fr', '1fr', '1fr'],
  },
  clients: { title: 'Clients', columns: ['2fr', '1fr', '1fr', '1fr'] },
  estimates: { title: 'Estimates', columns: ['2fr', '1fr', '1fr', '1fr'] },
  packages: { title: 'Photography Packages', view: 'cards' },
  bookings: { title: 'Bookings', columns: ['2fr', '1fr', '1fr', '1fr'] },
  calendar: { title: 'Shoot Calendar', view: 'calendar' },
  assignments: {
    title: 'Work Assignments',
    columns: ['2fr', '1fr', '1fr', '1fr'],
  },
  delivery: {
    title: 'Editing & Delivery',
    columns: ['2fr', '1fr', '1fr', '1fr', '1fr'],
  },
  'team-members': {
    title: 'Team Members',
    columns: ['2fr', '1.3fr', '1fr', '1fr', '1fr'],
  },
  payments: { title: 'Payments & Outstanding', view: 'finance' },
  documents: { title: 'Document register', columns: ['1.4fr', '2fr', '1fr'] },
  'team-payments': { title: 'Team Payments', view: 'finance' },
  expenses: { title: 'Expenses', view: 'finance' },
  'profit-loss': { title: 'Profit & Loss', view: 'finance' },
  team: { title: 'Team & Access', columns: ['2fr', '1fr', '1fr', '1fr'] },
  'activity-log': {
    title: 'Activity Log',
    columns: ['1fr', '2fr', '1fr', '1fr'],
  },
  settings: { title: 'Settings', view: 'profile' },
  profile: { title: 'My Profile', view: 'profile' },
  media: { title: 'Website photos', view: 'cards' },
  'my-shoots': { title: 'My Shoots', view: 'calendar' },
};

const detailTitles: Record<string, string> = {
  clients: 'Client profile',
  'team-members': 'Team member profile',
  bookings: 'Booking details',
  estimates: 'Estimate details',
  calendar: 'Shoot details',
  assignments: 'Assignment details',
  delivery: 'Editing job',
  documents: 'Document preview',
  'team-payments': 'Team document',
};

export function RouteLoading() {
  const role = useContext(AccountContext)?.session.role;
  const [module, detail] = useLocation().pathname.split('/').filter(Boolean);
  const name =
    module === 'estimates' && detail === 'packages' ? 'packages' : module;
  const page = routes[name];
  const detailTitle =
    name !== 'packages' && detail ? detailTitles[name] : undefined;
  const title = detailTitle ?? page?.title ?? 'Studio';
  const label = 'Loading ' + title.toLowerCase() + '…';
  const view = detailTitle ? 'profile' : page?.view;
  return (
    <div className="studio-route-loading">
      <Heading title={title} />
      {name === 'dashboard' ? (
        <DashboardSkeleton finances={role === 'owner'} />
      ) : view === 'profile' ? (
        <LoadingProfile label={label} />
      ) : view === 'calendar' ? (
        <LoadingCalendar />
      ) : view === 'cards' ? (
        <LoadingCards label={label} count={6} />
      ) : (
        <>
          {view === 'finance' && <LoadingCards label={label} />}
          <LoadingRows
            label={label}
            columns={page?.columns ?? ['2fr', '1fr', '1fr', '1fr']}
            pagination
          />
        </>
      )}
    </div>
  );
}
