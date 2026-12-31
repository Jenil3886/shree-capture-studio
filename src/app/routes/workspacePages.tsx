import { Dashboard } from '../../features/workspace/pages/Workspace';
import {
  Enquiries,
  Bookings,
  Estimates,
} from '../../features/sales/pages/Directory';
import { useEffect, useState } from 'react';
import { RouteLoading } from './RouteLoading';

const estimates = () => import('../../features/estimates/pages/Estimates');

const editing = () => import('../../features/editing/pages/Editing');

const calendar = () => import('../../features/calendar/pages/Calendar');

const assignments = () =>
  import('../../features/assignments/pages/Assignments');

const teamPayments = () =>
  import('../../features/team-payments/pages/TeamPayments');

const finance = () => import('../../features/finance/pages/Finance');

const members = () => import('../../features/team-members/pages/TeamMembers');

// Only the requested page's module is loaded. Keep code, never account data.
// A resolved import can render immediately without another Suspense retry.
function routePage<P extends object = object>(
  load: () => Promise<{ default: React.ComponentType<NoInfer<P>> }>,
) {
  let loaded: React.ComponentType<P> | undefined;
  let pending: Promise<void> | undefined;
  function prepare() {
    return (pending ??= load()
      .then((module) => {
        loaded = module.default;
      })
      .catch((error) => {
        pending = undefined;
        throw error;
      }));
  }
  function Page(props: P) {
    const [page, show] = useState(() => loaded);
    const [failure, fail] = useState<Error>();
    useEffect(() => {
      if (page) return;
      let live = true;
      void prepare().then(
        () => {
          if (live) show(() => loaded);
        },
        (error) => {
          if (live) fail(error);
        },
      );
      return () => {
        live = false;
      };
    }, [page]);
    if (failure) throw failure;
    const Screen = page;
    return Screen ? <Screen {...props} /> : <RouteLoading />;
  }
  return Object.assign(Page, { prepare });
}

export const ClientProfile = routePage<{ verified: boolean }>(
  () => import('../../features/clients/pages/ClientProfile'),
);

const DocumentRegister = routePage(
  () => import('../../features/documents/pages/DocumentRegister'),
);

const EstimateEditor = routePage(async () => ({
  default: (await estimates()).EstimateEditor,
}));

const EstimateDetails = routePage(async () => ({
  default: (await estimates()).EstimateDetails,
}));

export const DeliveryPage = routePage(editing);

export const EditingDetail = routePage(async () => ({
  default: (await editing()).EditingDetail,
}));

const Calendar = routePage(async () => ({
  default: (await calendar()).Calendar,
}));

const ShootDetails = routePage(async () => ({
  default: (await calendar()).ShootDetails,
}));

const TeamPayments = routePage(teamPayments);

const TeamDocument = routePage(async () => ({
  default: (await teamPayments()).TeamDocument,
}));

const Expenses = routePage(async () => ({
  default: (await finance()).Expenses,
}));

const Payments = routePage(async () => ({
  default: (await finance()).Payments,
}));

const ProfitLoss = routePage(async () => ({
  default: (await finance()).ProfitLoss,
}));

export const ApplicationSettings = routePage(
  () => import('../../features/settings/pages/ApplicationSettings'),
);

const Assignments = routePage(assignments);

const AssignmentDetails = routePage(async () => ({
  default: (await assignments()).AssignmentDetails,
}));

const TeamMembers = routePage(members);

const MemberProfile = routePage(async () => ({
  default: (await members()).MemberProfile,
}));

const StructuredEstimates = routePage(async () => ({
  default: (await import('../../features/estimates/pages/StructuredEstimates'))
    .StructuredEstimates,
}));

export const SamplePackages = routePage(
  () => import('../../features/packages/pages/SamplePackages'),
);

const BookingDetails = routePage(
  () => import('../../features/bookings/pages/Booking'),
);

export const Media = routePage(
  () => import('../../features/media/pages/Media'),
);

const Documents = routePage(
  () => import('../../features/documents/pages/Documents'),
);

const ActivityLog = routePage(
  () => import('../../features/activity-log/pages/ActivityLog'),
);

const TeamAccess = routePage(
  () => import('../../features/iam/pages/TeamAccess'),
);

export const screens = [
  { path: '/dashboard', title: 'Studio Dashboard', Page: Dashboard },
  { path: '/enquiries', title: 'Enquiries & Follow-ups', Page: Enquiries },
  { path: '/bookings', title: 'Bookings & Documents', Page: Bookings },
  { path: '/bookings/:id', title: 'Booking Details', Page: BookingDetails },
  { path: '/estimates', title: 'Estimates', Page: Estimates },

  {
    path: '/estimates/structured/new',
    title: 'Structured Estimate',
    Page: StructuredEstimates,
  },
  {
    path: '/estimates/structured/:id',
    title: 'Structured Estimate',
    Page: StructuredEstimates,
  },
  { path: '/estimates/new', title: 'New Estimate', Page: EstimateEditor },
  { path: '/estimates/:id', title: 'Estimate Details', Page: EstimateDetails },
  { path: '/estimates/:id/edit', title: 'Edit Estimate', Page: EstimateEditor },
  { path: '/assignments', title: 'Work Assignments', Page: Assignments },
  { path: '/assignments/:id', title: 'Assignment', Page: AssignmentDetails },
  { path: '/calendar', title: 'Shoot Calendar', Page: Calendar },
  { path: '/calendar/:id', title: 'Shoot Details', Page: ShootDetails },
  { path: '/delivery/:id', title: 'Editing Job', Page: EditingDetail },
  { path: '/delivery', title: 'Editing & Delivery', Page: DeliveryPage },
  { path: '/team-payments', title: 'Team Payments', Page: TeamPayments },
  { path: '/team-payments/:id', title: 'Team document', Page: TeamDocument },
  { path: '/payments', title: 'Payments & Outstanding', Page: Payments },
  { path: '/expenses', title: 'Expenses', Page: Expenses },
  { path: '/profit-loss', title: 'Profit & Loss', Page: ProfitLoss },
  { path: '/team-members', title: 'Team Members', Page: TeamMembers },
  { path: '/team-members/:id', title: 'Team Member', Page: MemberProfile },
  { path: '/activity-log', title: 'Activity Log', Page: ActivityLog },
  { path: '/team', title: 'Team & Access', Page: TeamAccess },
  { path: '/documents', title: 'Document register', Page: DocumentRegister },
  { path: '/documents/:id', title: 'Document Preview', Page: Documents },
];

export function warmWorkspaceRoute(path: string) {
  const page = screens.find((screen) => screen.path === path)?.Page;
  if (page && 'prepare' in page && typeof page.prepare === 'function')
    void page.prepare().catch(() => {
      // Navigation's route boundary handles a failed import.
    });
}
