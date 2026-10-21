import type { PriceList } from "@/api/pricing/api";
import { formatIST, formatRupees } from "@/lib/format";

function Cell({ c }: { c: { host: number; admin: number; total: number } }) {
  return (
    <div>
      <div className="text-base font-semibold text-gray-800 dark:text-white/90">{formatRupees(c.total)}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400">
        Host {formatRupees(c.host)} + Admin {formatRupees(c.admin)}
      </div>
    </div>
  );
}

/** Read-only view of one price list (the active one, or a history entry). */
export default function PriceSummary({ prices }: { prices: PriceList }) {
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full text-start">
          <caption className="sr-only">Price per minute</caption>
          <thead>
            <tr className="text-theme-xs text-gray-500 dark:text-gray-400">
              <th scope="col" className="py-2 pe-6 text-start font-medium">Call</th>
              <th scope="col" className="py-2 pe-6 text-start font-medium">Day</th>
              <th scope="col" className="py-2 text-start font-medium">Night</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/5">
            {(["audio", "video"] as const).map((k) => (
              <tr key={k}>
                <th scope="row" className="py-3 pe-6 text-start text-sm font-medium capitalize text-gray-700 dark:text-gray-300">{k}</th>
                <td className="py-3 pe-6"><Cell c={prices[k].day} /></td>
                <td className="py-3"><Cell c={prices[k].night} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Night hours: {prices.night.start} to {prices.night.end} ({prices.night.timezone})
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Set {formatIST(prices.createdAt)}
        {prices.note ? ` · ${prices.note}` : ""}
      </p>
    </div>
  );
}
