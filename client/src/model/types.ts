export interface Balances {
  availablePence: number;
  clearingPence: number;
  nextClearingAt: string | null;
  cardPence: number;
  withdrawnThisMonthPence: number;
  earnedThisYearPence: number;
}

export interface Job {
  id: string;
  reference: string;
  clientName: string;
  title: string;
  jobType: string;
  status: 'option' | 'confirmed' | 'completed' | 'cancelled';
  startDate: string;
  endDate: string | null;
  callTime: string | null;
  location: string | null;
  grossFeePence: number;
  commissionPercent: number;
  netFeePence: number;
  notes: string | null;
  completedAt: string | null;
  payment: 'unpaid' | 'clearing' | 'paid';
  availableAt: string | null;
}

export interface Entry {
  id: string;
  account: 'earnings' | 'card';
  kind: 'job_credit' | 'withdrawal' | 'card_opening' | 'card_topup' | 'card_spend';
  amountPence: number;
  status: 'clearing' | 'settled' | 'failed';
  description: string;
  availableAt: string | null;
  createdAt: string;
}

export interface Card {
  id: string;
  last4: string;
  expMonth: number;
  expYear: number;
  status: 'active' | 'frozen';
  openingBalancePence: number;
  weeklyTopupPence: number;
  issuedAt: string;
  nextTopupAt: string;
  appleWalletAddedAt: string | null;
  issuer: string;
}

export interface StatementLine {
  id: string;
  kind: Entry['kind'];
  description: string;
  amountPence: number;
  balancePence: number;
  at: string;
}

export interface Statement {
  month: string;
  label: string;
  openingPence: number;
  moneyInPence: number;
  moneyOutPence: number;
  closingPence: number;
  lines: StatementLine[];
  months: Array<{ month: string; label: string }>;
}

export interface BankAccount {
  id: string;
  accountHolder: string;
  sortCodeMasked: string;
  accountMasked: string;
  bankName: string | null;
}

export interface Provider {
  name: string;
  mode: 'live' | 'test';
}

export interface ModelDocument {
  id: string;
  category: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  message: string | null;
  status: 'received' | 'reviewed' | 'needs_attention';
  agentNote: string | null;
  uploadedAt: string;
  reviewedAt: string | null;
}

export interface ModelOverview {
  model: { displayName: string; board: string | null; agentName: string; agentEmail: string };
  balances: Balances;
  upcomingJobs: Job[];
  recentActivity: Entry[];
  card: Card | null;
  documents: Record<string, number>;
  provider: Provider;
  clearingHours: number;
}

export const DOCUMENT_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'identity', label: 'Passport or ID' },
  { value: 'right_to_work', label: 'Right to work' },
  { value: 'tax', label: 'Tax (UTR, self assessment)' },
  { value: 'contract', label: 'Signed contract' },
  { value: 'invoice', label: 'Invoice or expense receipt' },
  { value: 'polaroids', label: 'Polaroids' },
  { value: 'other', label: 'Something else' },
];
