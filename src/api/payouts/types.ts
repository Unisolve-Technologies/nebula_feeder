// HAND-WRITTEN from the payouts brief, because the OpenAPI spec was not reachable when
// this was built. Once the backend is running, run `npm run api:types` and replace
// these with Data<...> types from the generated schema so any drift shows up as a type error.
// All money is rupees; dates are Indian calendar days ("YYYY-MM-DD").

export interface Bucket {
  minutes: number;
  amount: number;
  calls: number;
}

/** One Indian calendar day of a host's earnings (the day the calls ENDED). */
export interface PerformanceDay {
  id: string;
  date: string;
  dayAudio: Bucket;
  dayVideo: Bucket;
  nightAudio: Bucket;
  nightVideo: Bucket;
  totalMinutes: number;
  totalCalls: number;
  totalAmount: number;
  manualCredit: number;
  manualDebit: number;
  payable: number;
  isPaid: boolean;
  /** Indian time, e.g. 2026-11-05T18:30:00+05:30. */
  paidAt: string | null;
}

export interface HostPerformanceDay extends PerformanceDay {
  hostId: string;
  hostName: string | null;
  hostPhone: string | null;
}

export type BlockedReason = "HOST_SUSPENDED" | "NOTHING_TO_PAY" | "NOT_POSITIVE";

export interface OverviewItem {
  hostId: string;
  hostName: string | null;
  hostPhone: string | null;
  isSuspended: boolean;
  unpaidDays: number;
  firstUnpaidDate: string;
  lastUnpaidDate: string;
  earned: number;
  manualCredit: number;
  manualDebit: number;
  payable: number;
  balance: number;
  canPay: boolean;
}

export interface OverviewPage {
  to: string;
  nextCursor: string | null;
  items: OverviewItem[];
}

export interface PayoutPreview {
  hostId: string;
  hostName: string | null;
  hostPhone: string | null;
  isSuspended: boolean;
  balance: number;
  from: string | null;
  to: string | null;
  days: PerformanceDay[];
  earned: number;
  manualCredit: number;
  manualDebit: number;
  payable: number;
  canPay: boolean;
  blockedReason: BlockedReason | null;
}

export interface PayBody {
  from: string;
  to: string;
  note?: string;
}

export interface PayResult {
  id: string;
  hostId: string;
  from: string;
  to: string;
  days: number;
  earned: number;
  manualCredit: number;
  manualDebit: number;
  amount: number;
  note: string | null;
  paidAt: string;
}

export type AdjustmentKind = "credit" | "debit";

export interface AdjustmentBody {
  kind: AdjustmentKind;
  amount: number;
  reason: string;
}

export interface AdjustmentResult {
  id: string;
  kind: AdjustmentKind;
  amount: number;
  reason: string;
  date: string;
  balanceAfter: number;
  balance: number;
  createdAt: string;
}

export interface AdjustmentItem {
  id: string;
  kind: AdjustmentKind;
  amount: number;
  reason: string;
  date: string;
  balanceAfter: number;
  adminId: string | null;
  createdAt: string;
}

export interface AdjustmentPage {
  items: AdjustmentItem[];
  nextCursor: string | null;
}

export interface PerformancePage {
  items: HostPerformanceDay[];
  nextCursor: string | null;
}

export interface PerformanceSummary {
  days: number;
  dayAudio: Bucket;
  dayVideo: Bucket;
  nightAudio: Bucket;
  nightVideo: Bucket;
  totalMinutes: number;
  totalCalls: number;
  totalAmount: number;
  manualCredit: number;
  manualDebit: number;
  unpaidPayable: number;
}

/** A reversed payout stays in the list; a repayment is a separate, newer row. */
export type PayoutStatus = "paid" | "reversed";

export interface HistoryItem {
  id: string;
  hostId: string;
  hostName: string | null;
  hostPhone: string | null;
  adminId: string | null;
  from: string;
  to: string;
  days: number;
  earned: number;
  manualCredit: number;
  manualDebit: number;
  amount: number;
  note: string | null;
  paidAt: string;
  status: PayoutStatus;
  /** The three reverse fields are null for a paid payout. */
  reversedAt: string | null;
  reversedBy: string | null;
  reverseReason: string | null;
}

export interface HistoryPage {
  items: HistoryItem[];
  nextCursor: string | null;
}

export interface HistoryFilters {
  hostId?: string;
  status?: PayoutStatus;
}

/** A day the payout settled. `isPaid`/`payoutId` show where the day stands NOW. */
export interface PayoutDayRow extends PerformanceDay {
  payoutId: string | null;
}

export interface PayoutDetail extends HistoryItem {
  /** Oldest first. May be empty. */
  dayRows: PayoutDayRow[];
}

export interface ReverseBody {
  reason: string;
}

export interface PerformanceFilters {
  hostId?: string;
  from?: string;
  to?: string;
  isPaid?: boolean;
}

// HAND-WRITTEN from the bulk payout brief, because POST /payouts/bulk-pay was not in the OpenAPI spec
// this was built against. Once it is, run `npm run api:types` and replace these with generated types.
export interface BulkPayItem {
  hostId: string;
  status: "paid" | "failed";
  /** The payout when paid, otherwise null. */
  payout: PayResult | null;
  /** Set when failed, otherwise null. */
  error: { code: string; message: string } | null;
}

/** A 200 answer, even when some hosts failed. `totalAmount` is the rupees actually paid. */
export interface BulkPayResult {
  requested: number;
  paid: number;
  failed: number;
  totalAmount: number;
  /** One per host, in no particular order. */
  items: BulkPayItem[];
}
