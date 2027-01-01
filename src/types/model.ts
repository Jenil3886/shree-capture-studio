import { studioBrand, studioContactText } from '../config/studioBrand';

export type DeliverableSelection = {
  id: string;
  kind:
    | 'Highlight Film'
    | 'Full Video'
    | 'Short Video'
    | 'Wedding Cinematic Film'
    | 'Raw Data'
    | 'Reels'
    | 'Edited Photos'
    | 'Photo Album'
    | 'Custom';
  quantity?: string;
  duration?: string;
  resolution?: 'Full HD' | '4K';
  functionCoverage?: string;
  specificationsConfirmed?: true;
  photoCount?: string;
  size?: string;
  pages?: string;
  name?: string;
};

export type Client = {
  id: string;
  name: string;
  phone: string;
  couple: string;
  address: string;
};

export type Shoot = {
  resources?: string[];
  id: string;
  name: string;
  date: string;
  start: string;
  end: string;
  endDate?: string;
  venue: string;
  coverage: string[];
  crew: string[];
  crewRequirements?: import('../features/bookings/crew').CrewRequirement[];
  clientId: string;
};

export type Lead = {
  id: string;
  clientId: string;
  source: string;
  request: string;
  city?: string;
  followup: string;
  followupNote?: string;
  viewStatus?: 'New' | 'Follow-up Due' | 'Quoted' | 'Converted';
  estimateId?: string;
  shoot?: {
    category: string;
    city: string;
    date: string;
    story?: string;
    requirements: string;
  };
};

export type Quote = {
  format?: 'structured';
  structuredVersion?: number;
  structuredSummary?: {
    title: string;
    clientName: string;
    totalPaise: number;
    date: string;
  };
  id: string;
  clientId: string;
  versions: QuoteVersion[];
  number?: string;
  accepted?: number;
  bookingId?: string;
};

export const estimatePaymentTriggers = {
  acceptance: 'On client acceptance',
  booking: 'On booking confirmation',
  'event-start': 'When the first event starts',
  'event-end': 'After completion of all functions',
  delivery: 'On final delivery',
} as const;

export type EstimatePaymentTrigger = keyof typeof estimatePaymentTriggers;

export type DefaultPaymentTerm = {
  id: string;
  name: string;
  value: number;
  paymentTrigger: EstimatePaymentTrigger;
};

export type EstimatePaymentTerm = {
  paymentTrigger?: EstimatePaymentTrigger;
  id: string;
  name: string;
  mode: 'fixed' | 'percentage' | 'remaining';
  // Paise for fixed terms, basis points for percentages.
  value: number;
};

export type IssuedPaymentMilestone = {
  paymentTrigger?: EstimatePaymentTrigger;
  id: string;
  label: string;
  amount: number;
  percentage?: number;
};

export type QuoteVersion = {
  paymentTerms?: EstimatePaymentTerm[];
  number: number;
  events: Shoot[];
  deliverables: string[];
  deliverableSelections?: DeliverableSelection[];
  price: number;
  extras: number;
  chargeableExtras?: { label: string; value: number }[];
  discount: number;
  terms: string;
  change: string;
  date: string;
};

export type Milestone = {
  percentage?: number;
  paymentTrigger?: EstimatePaymentTrigger;
  due?: string;
  basis?: string;
  id: string;
  label: string;
  amount: number;
};

export type Delivery = {
  id: string;
  name: string;
  owner: string;
  due: string;
  selected: number;
  stage:
    | 'In editing'
    | 'Selections ready'
    | 'Design sent'
    | 'Approved'
    | 'Printing'
    | 'Delivered';
};

export type Booking = {
  duePaise?: number;
  acceptedOn?: string;
  id: string;
  clientId: string;
  estimateId: string;
  version: number;
  total: number;
  events: Shoot[];
  deliverables: Delivery[];
  milestones: Milestone[];
  status: 'Confirmed' | 'Cancelled' | 'Completed';
  activity: string[];
  orderId: string;
  date: string;
};

export type Split = {
  project: string;
  milestone?: string;
  invoice?: string;
  paise: number;
};

export type PriceLine = {
  label: string;
  units: number;
  rate: number;
  unit: string;
  output?: string;
};

export type FinancialEvent = {
  type: string;
  actor: string;
  at: string;
  reason: string;
  client: string;
  project?: string;
  payment?: string;
  doc?: string;
  lines?: PriceLine[];
  paise?: number;
  splits?: Split[];
  due?: string;
  source?: string;
  pricing?: 'Package' | 'Items';
};

export type Payment = {
  clientId?: string;
  reference?: string;
  splits?: Split[];
  reverses?: string;
  actor?: string;
  at?: string;
  id: string;
  bookingId: string;
  milestoneId: string;
  amount: number;
  date: string;
  mode: string;
  note: string;
  kind: 'Payment' | 'Correction' | 'Refund';
  receiptId: string;
};

export type Expense = {
  jobId?: string;
  reference?: string;
  id: string;
  bookingId: string;
  vendor: string;
  category: string;
  total: number;
  transactions: { date: string; amount: number; voucherId?: string }[];
  date: string;
};

export type BusinessContact = {
  calling: string;
  whatsapp: string;
  email: string;
  template: string;
  followUp: boolean;
  alternateCalling?: string;
  useCallingForWhatsApp?: boolean;
  disclosure?: Partial<
    Record<'calling' | 'email' | 'whatsapp' | 'alternateCalling', boolean>
  >;
  backup?: {
    calling?: string;
    email?: string;
    approved: boolean;
    expiresAt: string;
  };
};
export type BusinessProfile = {
  legalName?: string;
  tagline?: string;
  description?: string;
  foundingYear?: number;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  serviceLocations?: string;
  maps?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  branding?: Partial<
    Record<
      | 'logo'
      | 'alternateLogo'
      | 'favicon'
      | 'icon'
      | 'socialImage'
      | 'documentLogo'
      | 'watermark',
      string
    >
  > & {
    watermarkEnabled?: boolean;
    watermarkOpacity?: number;
    watermarkSize?: number;
  };
  disclosure?: Partial<
    Record<
      | 'address'
      | 'maps'
      | 'instagram'
      | 'facebook'
      | 'youtube'
      | 'tagline'
      | 'description'
      | 'serviceLocations'
      | 'foundingYear',
      boolean
    >
  >;
  useBusinessContactOnDocuments?: boolean;
};
export type Settings = {
  businessProfile?: BusinessProfile;
  businessContact?: BusinessContact;
  name: string;
  contacts: string;
  email: string;
  address: string;
  terms: string;
  quotationValidityDays?: number;
  estimatePrefix: string;
  orderPrefix: string;
  receiptPrefix: string;
  billPrefix: string;
  packages: {
    id: string;
    name: string;
    price: number;
    deliverableSelections?: DeliverableSelection[];
  }[];
  team: {
    id: string;
    name: string;
    role: string;
    inactive?: boolean;
    manualOnly?: boolean;
  }[];
};

export type DocumentRecord = {
  issuedOn?: string;
  receiptType?: 'AdvanceReceipt' | 'PartialReceipt' | 'FinalReceipt';
  projectReference?: string;
  paymentSchedule?: IssuedPaymentMilestone[];
  id: string;
  number: string;
  templateVersion?: number;
  crewLayout?: 1;
  kind:
    | 'Estimate / Quotation'
    | 'Booking Order Form'
    | 'Final Bill'
    | 'Client Statement'
    | 'Payment Receipt'
    | 'Expense Voucher';
  financial?: boolean;
  jobId?: string;
  due?: string;
  balance?: number;
  advance?: number;
  subtotal?: number;
  client: Client;
  studio: Settings;
  brand?: {
    logo?: string;
    watermark?: string;
    watermarkEnabled?: boolean;
    watermarkOpacity?: number;
    watermarkSize?: number;
  };
  date: string;
  events: Shoot[];
  deliverables: string[];
  total: number;
  received: number;
  transaction?: Pick<Payment, 'amount' | 'mode' | 'kind' | 'note'>;
  rows: {
    unit?: string;
    units?: number;
    rate?: number;
    label: string;
    value: number;
    agreed?: number;
    receiptNumber?: string;
    date?: string;
    method?: string;
  }[];
  note: string;
  standard?: import('../features/estimates/components/EstimateStandard').Standard;
  terms?: string;
  validUntil?: string;
  estimateId?: string;
  bookingId?: string;
};

export type StudioData = {
  jobs?: { id: string; name: string }[];
  totals?: { direct: number; overhead: number; due: number };
  conflicts?: [
    Pick<Shoot, 'id' | 'date' | 'name'>,
    Pick<Shoot, 'id' | 'name'>,
  ][];
  projectTitle?: string;
  metrics?: { shoots: number; due: number; received: number; balances: number };
  hasClients?: boolean;
  structuredEnabled?: boolean;
  bookingRows?: {
    id: string;
    name?: string;
    number?: string;
    date?: string;
    status: string;
    duePaise?: number;
  }[];
  estimateRows?: {
    id: string;
    number: string;
    structured?: boolean;
    name?: string;
    date: string;
    totalPaise?: number;
    bookingId?: string;
    status: string;
  }[];
  finance?: FinancialEvent[];
  clients: Client[];
  leads: Lead[];
  quotes: Quote[];
  bookings: Booking[];
  shoots: Shoot[];
  payments: Payment[];
  expenses: Expense[];
  documents: DocumentRecord[];
  settings: Settings;
};

export const uid = () => crypto.randomUUID();

export const emptySettings: Settings = {
  name: studioBrand.name,
  contacts: studioContactText,
  email: studioBrand.email,
  address: '',
  terms: '',
  quotationValidityDays: undefined,
  estimatePrefix: 'EST-',
  orderPrefix: 'ORD-',
  receiptPrefix: 'RCP-',
  billPrefix: 'INV-',
  packages: [],
  team: [],
};

export function estimateNumber(data: StudioData, quote: Quote) {
  return (
    quote.number ??
    data.documents.find(
      (d) => d.kind === 'Estimate / Quotation' && d.estimateId === quote.id,
    )?.number ??
    'Draft estimate'.toUpperCase()
  );
}

export { studioBrand, studioContactText } from '../config/studioBrand';

export { money, toPaise } from '../utils/currency';

export { today, dateLabel } from '../utils/dates';

export {
  allShoots,
  hasEventTimes,
  eventBounds,
  overlap,
  nextDay,
  scheduleDateLabel,
  scheduleTimeLabel,
  scheduleLabel,
  compareSchedules,
} from '../features/calendar/eventSchedule';

export {
  splits,
  paymentRows,
  quoteTotal,
  netReceived,
  expensesPaid,
  expensesFor,
  outstanding,
  onMilestone,
} from '../features/finance/workspaceMoney';
