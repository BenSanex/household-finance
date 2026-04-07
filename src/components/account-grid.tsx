import type { AccountCard } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

function formatBalance(value: number) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

export function AccountGrid({ accounts }: { accounts: AccountCard[] }) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Connections</p>
          <h3>Institution health</h3>
        </div>
      </div>
      {accounts.length ? (
        <div className="account-grid">
          {accounts.map((account) => (
            <div key={account.id} className="account-card">
              <div>
                <p className="account-institution">{account.institution}</p>
                <h4>{account.name}</h4>
              </div>
              <span className={`pill pill-${account.status}`}>{account.status.replace("_", " ")}</span>
              <p className="account-balance">
                {formatBalance(
                  account.kind === "credit" || account.kind === "loan" ? -Math.abs(account.balance) : account.balance
                )}
              </p>
              <p className="account-meta">
                {account.kind} ending in {account.mask}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          kicker="No accounts"
          title="No synced accounts yet."
          message="Link a Plaid institution and active accounts will show up here with balances and connection status."
        />
      )}
    </article>
  );
}
