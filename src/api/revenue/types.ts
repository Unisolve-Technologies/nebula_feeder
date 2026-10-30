// HAND-WRITTEN from the revenue brief, because the OpenAPI spec was not reachable when
// this was built. Once the backend is running, run `npm run api:types` and replace these
// with Data<...> types from the generated schema so any drift shows up as a type error.
// All money is rupees (never coins); days are Indian calendar days ("YYYY-MM-DD"), inclusive.
import type { BonusKind, CallBucket, GroupBy } from "@/lib/revenue";

export type { GroupBy };

export interface RevenueRange {
  from: string;
  to: string;
}

export interface CallsBlock extends CallBucket {
  dayAudio: CallBucket;
  dayVideo: CallBucket;
  nightAudio: CallBucket;
  nightVideo: CallBucket;
}

export interface CashIn {
  orders: number;
  amount: number;
}

export interface BonusesGiven {
  register: { count: number; amount: number };
  recharge: { orders: number; amount: number };
  total: number;
}

export interface HostPayoutsBlock {
  count: number;
  paid: number;
  reversedCount: number;
  reversed: number;
  net: number;
}

export interface RevenueSummary {
  from: string;
  to: string;
  includesToday: boolean;
  cashIn: CashIn;
  bonusesGiven: BonusesGiven;
  calls: CallsBlock;
  hostPayouts: HostPayoutsBlock;
  /** Held right now, not filtered by the date range. */
  wallets: { balance: number; unusedRecharge: number; asOf: string };
  reconciliation: { expectedBalance: number; actualBalance: number; difference: number; ok: boolean };
}

export interface TrendItem {
  from: string;
  to: string;
  includesToday: boolean;
  cashIn: CashIn;
  bonusesGiven: BonusesGiven;
  calls: CallsBlock;
  hostPayouts: HostPayoutsBlock;
}

export interface RevenueDaily {
  groupBy: GroupBy;
  from: string;
  to: string;
  items: TrendItem[];
}

export interface PlanRevenueItem {
  planId: string;
  name: string;
  orders: number;
  buyers: number;
  cashIn: number;
  bonusGiven: number;
}

export interface RevenuePlans {
  from: string;
  to: string;
  items: PlanRevenueItem[];
}

export interface HostRevenueItem {
  hostId: string;
  hostName: string | null;
  hostPhone: string | null;
  calls: number;
  minutes: number;
  userPaid: number;
  hostShare: number;
  platformEarnings: number;
}

export interface RevenueHosts {
  from: string;
  to: string;
  items: HostRevenueItem[];
}

export interface BonusItem {
  id: string;
  kind: BonusKind;
  /** Indian time, e.g. 2026-11-05T18:30:00+05:30. */
  at: string;
  userId: string;
  customerCode: string | null;
  phone: string | null;
  amount: number;
  /** Set only for recharge bonuses. */
  orderId: string | null;
}

export interface RevenueBonuses {
  from: string;
  to: string;
  items: BonusItem[];
  nextCursor: string | null;
}
