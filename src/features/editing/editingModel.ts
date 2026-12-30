import { dateLabel } from '../../utils/dates';
import type { Assignment } from '../workspace/work';

export const services = [
  'Photo editing',
  'Photo retouching',
  'Wedding highlight film',
  'Full wedding film',
  'Cinematic video',
  'Traditional video editing',
  'Instagram reels',
  'Teaser',
  'Album design',
  'Custom',
];

export type Batch = {
  task: string;
  id: string;
  version: number;
  quantity: number;
  stage: string;
  preview?: string;
  approval?: { approver: string; approvedOn: string; method: string };
  delivery?: {
    recipient: string;
    delivered: string;
    final?: string;
    offline?: string;
  };
};

export type Output = {
  id: string;
  service: string;
  quantity: number;
  unit: string;
  name: string;
  stage: string;
  due: string;
  start: string;
  duration?: string;
  size?: string;
  pages?: number;
  instructions: string;
  completed: number;
  free: number;
  delivered: number;
  selected?: number;
  legacy?: { owner: string; stage: string; selected: number };
  files: {
    label: string;
    kind: string;
    url: string;
    received: string;
    expiry?: string;
  }[];
  batches: Batch[];
};

export type Task = Assignment & { editing: NonNullable<Assignment['editing']> };

export type Job = {
  booking?: { status: string; estimateId?: string; version?: number };
  _id: string;
  revision: number;
  ref: string;
  name: string;
  clientId: string;
  client: string;
  bookingId?: string;
  due: string;
  nextDue: string;
  priority: string;
  external: string;
  brief: string;
  amount?: number;
  stage: string;
  state: string;
  created: string;
  overdue: boolean;
  quantity: number;
  completed: number;
  outputs: Output[];
  tasks: Task[];
  history: {
    actor: string;
    at: string;
    message: string;
    batch?: string;
    version?: number;
    charge?: number;
    agreement?: string;
    details?: { preview?: string };
  }[];
};

export type Row = {
  id: string;
  ref: string;
  name: string;
  client: string;
  bookingId?: string;
  stage: string;
  progress: { unit: string; quantity: number; completed: number }[];
  due: string;
  overdue: boolean;
  scope: string[];
  editors: string[];
  unassigned: boolean;
};

export type List = {
  total: number;
  counts: Record<string, number>;
  items: Row[];
  services: string[];
};

export const tabs = [
  'Overview',
  'Deliverables',
  'Assignments',
  'Files & References',
  'Reviews & Revisions',
  'Delivery',
  'Activity History',
  'Billing',
  'Team costs',
];

export const dates = (s: string) => (s ? dateLabel(s) : 'No deadline');

export const live = (a: Task) =>
  !['Completed', 'Cancelled', 'Replaced'].includes(a.status);
