import { money } from '../../utils/currency';

export const url = 'quotations/operations';

export type Gear = {
  id: string;
  event: string;
  name: string;
  quantity: number;
  variant: string;
  state: string;
  source: string;
  asset?: string;
  bookingId?: string;
  start: number;
  end: number;
  proof?: string;
};

export type Asset = {
  reservations: number;
  free?: number;
  _id: string;
  name: string;
  variant: string;
  serial: string;
  capacity: number;
  condition: string;
  prep: number;
  transport: number;
  downtime: { start: string; end: string }[];
};

export type View = {
  inventory: { id: string; label: string }[];
  availableCrew: Record<string, number>;
  status: string;
  number: string;
  title: string;
  version: number;
  client: string;
  acceptedAt: string;
  bookingId?: string;
  total: number;
  received: number;
  expectedAdvance: number;
  required?: number;
  advance?: number;
  paid: number;
  unverified: boolean;
  fingerprint: string;
  schedule: boolean;
  positions: number;
  history: string[];
  exceptions?: string[];
  estimated: number | null;
  actual?: { incurred: number; teamDue: number; reasons: string[] };
  supplierDue: number;
  advances: {
    net: number;
    payment: string;
    receipt: string;
    date: string;
    mode: string;
    reference: string;
    verified?: string;
  }[];
  equipment: Gear[];
  tasks: { name?: string; role: string; status: string; event: string }[];
  events: {
    id: string;
    name: string;
    date: string;
    endDate?: string;
    start: string;
    end: string;
    venue: string;
    completed?: string;
    crewRequirements: { quantity: number; label: string }[];
  }[];
  milestones: {
    id: string;
    name: string;
    basis: string;
    due: string;
    allocated: number;
    amountPaise: number;
    status: string;
    date?: string;
    anchor: string;
  }[];
  outputs: {
    id: string;
    name: string;
    quantity: number;
    unit: string;
    assigned: boolean;
    deliveryMethod: string;
    scope: string;
    dependencies: string;
    specifications: { label: string; value: string }[];
    deadline: string;
    anchor: string;
    due?: string;
    work?: { stages: string[]; current: string; trigger?: string };
    delivery: ({
      recipient: string;
      delivered: string;
      offline?: string;
    } | null)[];
  }[];
};

export const inr = (n: number) => money(n / 100);

export const err = (e: unknown) =>
  e instanceof Error ? e.message : 'Operation failed';

export const when = (time: number) =>
  new Date(time).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
