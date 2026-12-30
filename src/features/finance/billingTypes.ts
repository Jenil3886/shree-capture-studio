import type { ReactNode } from 'react';
import { type Payment, type Split, type FinancialEvent, type PriceLine } from '../../types/model';
import { titles } from './billingModel';

type FullProject = {
  structured?: boolean;
  id: string;
  name: string;
  client: string;
  kind: string;
  agreed: number | null;
  subtotal: number;
  extra: number;
  discount: number;
  paid: number;
  remaining: number;
  billed: number;
  receivable: number;
  unbilled: number;
  invoice?: string;
  reference?: string;
  number?: string;
  draft?: FinancialEvent;
  cancelled: boolean;
  settled: boolean;
  pricing: string;
  lines: PriceLine[];
  history: FinancialEvent[];
  adjustments: FinancialEvent[];
  outputs?: {
    id: string;
    name: string;
    unit: string;
    quantity: number;
    pages?: number;
  }[];
  milestones?: {
    due?: string;
    basis?: string;
    id: string;
    label: string;
    remaining: number;
  }[];
  revisions?: { source: string; paise: number; label: string }[];
};

type ClientProject = Pick<
  FullProject,
  | 'id'
  | 'name'
  | 'client'
  | 'kind'
  | 'agreed'
  | 'paid'
  | 'remaining'
  | 'billed'
  | 'receivable'
  | 'unbilled'
  | 'invoice'
  | 'reference'
  | 'number'
  | 'cancelled'
  | 'settled'
  | 'milestones'
>;

export type Project = ClientProject | FullProject;

export type Receipt = Omit<Payment, 'bookingId' | 'milestoneId'> & {
  visiblePaise?: number;
  remainingSplits?: Split[];
  client: string;
  available: number;
  left: number;
  number: string;
  splits: Split[];
};

type Bill = {
  id: string;
  number: string;
  date: string;
  client: string;
  project: string;
  status: string;
  total: number;
};

export type History = Ledger & {
  count: number;
  clients: { id: string; name: string }[];
  totals: ClientLedger['totals'];
};

export type Ledger = {
  count?: number;
  clients?: { id: string; name: string }[];
  totals?: Record<
    | 'agreed'
    | 'billed'
    | 'paid'
    | 'receivable'
    | 'unbilled'
    | 'advances'
    | 'visible',
    number
  >;
  projects: Project[];
  payments: Receipt[];
  revision: number;
  documents: Bill[];
  events: FinancialEvent[];
};

export type Action = {
  type: keyof typeof titles;
  p?: Project;
  r?: Receipt;
  client?: string;
};

export type ClientLedger = Omit<
  Ledger,
  'revision' | 'payments' | 'projects'
> & {
  projects: ClientProject[];
  payments: (Receipt & { visiblePaise: number })[];
  totals: Record<
    | 'agreed'
    | 'billed'
    | 'paid'
    | 'receivable'
    | 'unbilled'
    | 'advances'
    | 'visible',
    number
  >;
  counts: Record<'projects' | 'payments' | 'invoices' | 'events', number>;
};

export type ScopedAccount = {
  client: { id: string; name: string };
  ledger: ClientLedger;
  revision: number;
  pending: boolean;
  reload: () => void;
  pager: (key: string, count: number) => ReactNode;
  filters: URLSearchParams;
  patch: (values: Record<string, string>) => void;
  exportPayments: () => Promise<void>;
};
