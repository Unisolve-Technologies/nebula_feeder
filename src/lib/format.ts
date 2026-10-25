const IST = "Asia/Kolkata";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Admin screens speak rupees (never coins): 4.5 -> "₹4.50". */
export const formatRupees = (amount: number) => rupees.format(amount);

/** ISO UTC timestamp -> Indian time, e.g. "22 Oct 2026, 3:30 pm". */
export function formatIST(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: IST,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Calendar date ("YYYY-MM-DD") -> "22 Oct 2026", with no timezone shift. */
export function formatDate(date: string | null | undefined): string {
  if (!date) return "—";
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** In the user's app 1 rupee = 15 coins. Preview only; the admin panel shows rupees. */
export const COINS_PER_RUPEE = 15;

const plain = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Whole rupees as "₹499", otherwise two decimals as "₹49.50". */
export const formatPlanRupees = (amount: number) =>
  Number.isInteger(amount) ? `₹${plain.format(amount)}` : `₹${amount.toFixed(2)}`;

/** Rupees -> coins for the live preview, e.g. 549 -> "8,235 coins". */
export const formatCoins = (rupees: number) =>
  `${new Intl.NumberFormat("en-IN").format(Math.round(rupees * COINS_PER_RUPEE))} coins`;
