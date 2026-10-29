import { Link, useNavigate } from "react-router";
import type { HistoryItem } from "@/api/payouts/types";
import { HostLink, Money, PayoutStatusBadge } from "@/components/payouts/PayoutBits";
import { formatDate } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";

const th = "px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
const td = "px-4 py-3 align-top text-theme-sm text-gray-700 dark:text-gray-300";

interface PayoutHistoryTableProps {
  rows: HistoryItem[];
  /** The host column is pointless on a single host's page. */
  showHost?: boolean;
  dimmed?: boolean;
}

/** Payouts with their status. A click anywhere on a row opens the payout. */
export default function PayoutHistoryTable({ rows, showHost = true, dimmed = false }: PayoutHistoryTableProps) {
  const navigate = useNavigate();
  return (
    <div className={cn("max-w-full overflow-x-auto transition", dimmed && "opacity-60")}>
      <table className="w-full min-w-[1100px]">
        <caption className="sr-only">Payout history</caption>
        <thead className="border-b border-gray-100 dark:border-white/5">
          <tr>
            <th scope="col" className={th}>Paid at (IST)</th>
            {showHost && <th scope="col" className={th}>Host</th>}
            <th scope="col" className={th}>Status</th>
            <th scope="col" className={th}>Period</th>
            <th scope="col" className={th}>Days</th>
            <th scope="col" className={th}>Earned</th>
            <th scope="col" className={th}>Credits</th>
            <th scope="col" className={th}>Debits</th>
            <th scope="col" className={th}>Amount paid</th>
            <th scope="col" className={th}>Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
          {rows.map((p) => {
            const reversed = p.status === "reversed";
            return (
              <tr
                key={p.id}
                onClick={() => navigate(`/payouts/${p.id}`)}
                className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3"
              >
                <td className={`${td} whitespace-nowrap`} title={p.adminId ? `Paid by admin ${p.adminId}` : undefined}>
                  <Link to={`/payouts/${p.id}`} onClick={(e) => e.stopPropagation()} className="text-brand-500 hover:text-brand-600 dark:text-brand-400">
                    {formatIstDateTime(p.paidAt)}
                  </Link>
                </td>
                {showHost && <td className={td}><HostLink hostId={p.hostId} name={p.hostName} phone={p.hostPhone} /></td>}
                <td className={td}>
                  <PayoutStatusBadge status={p.status} />
                  {reversed && p.reverseReason && (
                    <div className="mt-1 max-w-48 text-xs text-gray-500 dark:text-gray-400">{p.reverseReason}</div>
                  )}
                </td>
                <td className={`${td} whitespace-nowrap`}>{formatDate(p.from)} to {formatDate(p.to)}</td>
                <td className={td}>{p.days}</td>
                <td className={td}><Money value={p.earned} /></td>
                <td className={td}><Money value={p.manualCredit} /></td>
                <td className={td}><Money value={p.manualDebit} /></td>
                <td className={cn(td, reversed && "text-gray-400 line-through dark:text-gray-500")}>
                  <Money value={p.amount} strong={!reversed} />
                </td>
                <td className={td}>{p.note ?? "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
