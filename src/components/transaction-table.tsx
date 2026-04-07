import type { TransactionRow } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

function formatAmount(amount: number) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(amount);
}

export function TransactionTable({ rows }: { rows: TransactionRow[] }) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Recent activity</p>
          <h3>Ownership-aware ledger</h3>
        </div>
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Merchant</th>
                <th>Account</th>
                <th>Category</th>
                <th>Budget</th>
                <th>Owner</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.date}</td>
                  <td>
                    <strong>{row.merchant}</strong>
                    <span className="muted-tag">{row.source}</span>
                  </td>
                  <td>{row.account}</td>
                  <td>{row.category}</td>
                  <td>{row.budgetItem ? <span className="muted-tag">{row.budgetItem}</span> : "Unassigned"}</td>
                  <td className="capitalize">{row.member}</td>
                  <td>{formatAmount(row.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          kicker="No transactions"
          title="The ledger is empty."
          message="Posted Plaid transactions will appear here once at least one account has been synced."
        />
      )}
    </article>
  );
}
