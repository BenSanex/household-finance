import { AppShell } from "@/components/app-shell";
import { HoldingsTable } from "@/components/holdings-table";
import { StatCard } from "@/components/stat-card";
import { getAccounts, getHoldings } from "@/lib/domain/repository";

export default async function InvestmentsPage() {
  const [holdings, accounts] = await Promise.all([getHoldings(), getAccounts()]);
  const investmentAccounts = accounts.filter((account) => account.kind === "investment");
  const totalValue = holdings.reduce((sum, holding) => sum + holding.marketValue, 0);
  const largestHolding = holdings[0];
  const investmentBalance = investmentAccounts.reduce((sum, account) => sum + Math.max(account.balance, 0), 0);
  const metrics = [
    {
      label: "Holdings",
      value: `${holdings.length}`,
      change: largestHolding ? `${largestHolding.symbol} is the largest position` : "Waiting for Plaid holdings",
      tone: "neutral" as const
    },
    {
      label: "Portfolio value",
      value: Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
        totalValue || investmentBalance
      ),
      change: holdings.length ? "Based on synced holdings" : "Falling back to account balances",
      tone: "positive" as const
    },
    {
      label: "Investment accounts",
      value: `${investmentAccounts.length}`,
      change: investmentAccounts.length ? "Accounts linked through Plaid" : "No brokerages linked yet",
      tone: "neutral" as const
    },
    {
      label: "Top concentration",
      value: largestHolding ? `${largestHolding.allocation.toFixed(1)}%` : "0%",
      change: largestHolding ? largestHolding.name : "No position data yet",
      tone: largestHolding && largestHolding.allocation > 20 ? ("negative" as const) : ("neutral" as const)
    }
  ];

  return (
    <AppShell title="Investments" eyebrow="Brokerage posture">
      <section className="stats-grid">
        {metrics.map((metric) => (
          <StatCard key={metric.label} metric={metric} />
        ))}
      </section>
      <section className="single-grid">
        <HoldingsTable holdings={holdings} />
      </section>
      <section className="chart-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker">Brokerages</p>
              <h3>Linked investment accounts</h3>
            </div>
          </div>
          <div className="detail-list">
            {investmentAccounts.map((account) => (
              <div key={account.id} className="detail-row">
                <div>
                  <strong>{account.name}</strong>
                  <p className="panel-note">{account.institution}</p>
                </div>
                <span className={`pill pill-${account.status}`}>{account.status.replace("_", " ")}</span>
              </div>
            ))}
            {!investmentAccounts.length ? (
              <p className="panel-note">No investment accounts have been linked yet.</p>
            ) : null}
          </div>
        </article>
        <article className="callout-card">
          <p className="eyebrow">Institution gate</p>
          <h3>Holdings data is now sourced from Plaid when available.</h3>
          <p>
            The page prefers synced holdings, falls back to investment account balances when holdings are unavailable,
            and is the right place to validate Vanguard, Fidelity, Robinhood, and other brokerage connection quality.
          </p>
        </article>
      </section>
    </AppShell>
  );
}
