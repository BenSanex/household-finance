import type { HoldingRow } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

function formatCurrency(amount: number) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(amount);
}

export function HoldingsTable({ holdings }: { holdings: HoldingRow[] }) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Investments</p>
          <h3>Top positions</h3>
        </div>
      </div>
      {holdings.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Name</th>
                <th>Quantity</th>
                <th>Value</th>
                <th>Allocation</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((holding) => (
                <tr key={holding.symbol}>
                  <td>{holding.symbol}</td>
                  <td>{holding.name}</td>
                  <td>{holding.quantity.toFixed(2)}</td>
                  <td>{formatCurrency(holding.marketValue)}</td>
                  <td>{holding.allocation.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          kicker="No holdings"
          title="No investment positions have been synced."
          message="Investment holdings appear after a connected brokerage returns data through Plaid Investments."
        />
      )}
    </article>
  );
}
