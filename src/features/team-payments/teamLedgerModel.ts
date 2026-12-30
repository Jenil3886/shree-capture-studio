import { businessDay } from '../../utils/businessDay';
import { money } from '../../utils/currency';

type Person = {
  id: string;
  name: string;
  basis: string;
  roles: string[];
  skills?: string[];
};

type Rate = {
  id: string;
  member: string;
  role: string;
  unit: string;
  service: string;
  rate: number;
  effective: string;
};

type Line = { assignment: string; amount: number };

type Payment = {
  id: string;
  member: string;
  number: string;
  net: number;
  amount: number;
  available: number;
  allocations: Line[];
  lines: Line[];
  mode: string;
  date: string;
  reference: string;
  note: string;
};

export type Row = {
  id: string;
  member: string;
  memberName: string;
  kind: string;
  role: string;
  project: string;
  projectId: string;
  bookingId?: string;
  eventId?: string;
  label: string;
  status: string;
  date: string;
  stopped: boolean;
  closed: boolean;
  coveredBy?: string;
  excluded?: string;
  statusLabel: string;
  terms?: {
    rate: number;
    unit: string;
    quantity: number;
    service: string;
    due?: string;
    propose: boolean;
  };
  committed: number;
  earned: number;
  approved: number;
  pending: number;
  paid: number;
  due: number;
  adjustments: number;
  reimbursed: number;
  quantity: number;
  accepted: number;
  unit?: string;
  batch?: string;
  history: string[];
  snapshot?: { role: string; memberName: string; tasks: string[] };
};

type Log = {
  id: string;
  actor: string;
  at: string;
  member: string;
  title?: string;
  number?: string;
  earned?: number;
  approved?: number;
  settled?: string[];
  op: {
    type: string;
    assignment?: string;
    lines?: Line[];
    amount?: number;
    fee?: number;
    source?: string;
    reason?: string;
    kind?: string;
    note?: string;
    rate?: number;
    unit?: string;
    quantity?: number;
    role?: string;
    category?: string;
    basis?: string;
    coverage?: string;
    proof?: string;
    repeat?: string;
    propose?: boolean;
  };
};

export type Ledger = {
  version: string;
  units: string[];
  categories: string[];
  arrangements: string[];
  members: Person[];
  rates: Rate[];
  rows: Row[];
  payments: Payment[];
  events: Log[];
};

export const price = (n: number) => money(n / 100);

export const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

export const actions = {
  basis: 'Payment basis',
  rate: 'Default rate',
  retire: 'Retire rate',
  terms: 'Set agreement',
  exclude: 'No assignment fee',
  approve: 'Approve earnings',
  adjust: 'Adjust compensation',
  close: 'Cancellation settlement',
  pay: 'Record payment',
  apply: 'Apply advance',
  reverse: 'Correct payment',
  salary: 'Salary slip',
  statement: 'Member statement',
  summary: 'Settlement summary',
  ack: 'Payment acknowledgement',
};

export type Kind = keyof typeof actions;

export type Action = {
  type: Kind;
  member?: string;
  r?: Row;
  p?: Payment;
  rate?: Rate;
};

export const label = (r: Row) =>
  [r.project, r.label, r.snapshot?.role || r.role].filter(Boolean).join(' · ');

export const path = '/team-payments/';

export const day = businessDay;

export const isTime = (u: string) => u === 'Day' || u === 'Hour';
