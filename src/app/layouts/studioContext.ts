import type { WorkspaceIconName } from '../../components/ui/WorkspaceIcon';

export type ContextTone =
  | 'neutral'
  | 'slate'
  | 'violet'
  | 'sky'
  | 'indigo'
  | 'amber'
  | 'green'
  | 'blue'
  | 'cyan'
  | 'purple'
  | 'teal'
  | 'orange'
  | 'red';

type Context = { tone: ContextTone; icon: WorkspaceIconName };

const modules: Record<string, Context> = {
  dashboard: { tone: 'slate', icon: 'dashboard' },
  media: { tone: 'violet', icon: 'photos' },
  enquiries: { tone: 'sky', icon: 'enquiry' },
  clients: { tone: 'indigo', icon: 'member' },
  estimates: { tone: 'amber', icon: 'estimate' },
  bookings: { tone: 'green', icon: 'booking' },
  calendar: { tone: 'blue', icon: 'calendar' },
  assignments: { tone: 'cyan', icon: 'assignment' },
  delivery: { tone: 'purple', icon: 'clapperboard' },
  'team-members': { tone: 'indigo', icon: 'team' },
  payments: { tone: 'green', icon: 'wallet' },
  documents: { tone: 'slate', icon: 'estimate' },
  'team-payments': { tone: 'teal', icon: 'coins' },
  expenses: { tone: 'orange', icon: 'receipt' },
  'profit-loss': { tone: 'teal', icon: 'chart' },
  team: { tone: 'indigo', icon: 'shield' },
  'activity-log': { tone: 'slate', icon: 'history' },
  settings: { tone: 'neutral', icon: 'settings' },
  profile: { tone: 'neutral', icon: 'member' },
};

export function studioModule(pathname: string): Context | undefined {
  const segment = pathname.split('/')[1];
  return Object.hasOwn(modules, segment) ? modules[segment] : undefined;
}

export const estimateSteps = {
  client: { tone: 'indigo', icon: 'member' },
  events: { tone: 'blue', icon: 'calendar' },
  deliverables: { tone: 'purple', icon: 'delivery' },
  pricing: { tone: 'green', icon: 'wallet' },
  review: { tone: 'teal', icon: 'eye' },
} as const satisfies Record<string, Context>;

export function productionContext(label: string): Context {
  if (/album|book|print/i.test(label)) return { tone: 'indigo', icon: 'album' };
  if (/edit.*photo|image|gallery/i.test(label))
    return { tone: 'sky', icon: 'photos' };
  if (/photograph|camera/i.test(label)) return { tone: 'blue', icon: 'camera' };
  if (/highlight|film|reel|trailer/i.test(label))
    return { tone: 'purple', icon: 'clapperboard' };
  if (/video|cinema/i.test(label)) return { tone: 'violet', icon: 'video' };
  if (/drone/i.test(label)) return { tone: 'cyan', icon: 'drone' };
  return { tone: 'slate', icon: 'package' };
}

const statusGroups: { labels: string[]; appearance: Context }[] = [
  { labels: ['draft'], appearance: { tone: 'slate', icon: 'edit' } },
  {
    labels: [
      'pending',
      'awaiting',
      'awaiting review',
      'internal review',
      'submitted',
      'issued pending',
      'issuance pending',
      'issue requested',
      'unpaid',
      'partially paid',
      'outstanding',
      'on hold',
      'vacant',
      'unassigned',
      'follow-up due',
      'reserved',
    ],
    appearance: { tone: 'amber', icon: 'clock' },
  },
  {
    labels: [
      'sent',
      'issued',
      'marked sent',
      'link generated or rotated',
      'quoted',
    ],
    appearance: { tone: 'sky', icon: 'send' },
  },
  {
    labels: [
      'accepted',
      'approved',
      'confirmed',
      'paid',
      'completed',
      'converted',
      'active',
      'account active',
      'authoritative pdf ready',
    ],
    appearance: { tone: 'green', icon: 'success' },
  },
  {
    labels: ['in progress', 'in editing', 'in production', 'processing'],
    appearance: { tone: 'blue', icon: 'progress' },
  },
  { labels: ['delivered'], appearance: { tone: 'green', icon: 'delivery' } },
  {
    labels: [
      'overdue',
      'failed',
      'cancelled',
      'canceled',
      'declined',
      'expired',
      'refund',
      'refunded',
      'revoked',
      'client access revoked',
      'archived pdf unavailable',
    ],
    appearance: { tone: 'red', icon: 'failure' },
  },
  {
    labels: ['revision requested', 'revision required', 'needs review'],
    appearance: { tone: 'orange', icon: 'edit' },
  },
  {
    labels: [
      'suspended',
      'account suspended',
      'inactive',
      'archived',
      'superseded',
      'replaced',
    ],
    appearance: { tone: 'slate', icon: 'archive' },
  },
];
const statuses = new Map(
  statusGroups.flatMap(({ labels, appearance }) =>
    labels.map((label) => [label, appearance] as const),
  ),
);

export function studioStatus(label: string): Context | undefined {
  return statuses.get(
    label.trim().toLowerCase().replaceAll(/\s+/g, ' ').replace(/^\d+ /, ''),
  );
}
