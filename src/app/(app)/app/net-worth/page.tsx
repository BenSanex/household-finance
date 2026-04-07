import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { TrendChart } from "@/components/trend-chart";
import { getAccounts, getHoldings, getNetWorthTrend } from "@/lib/domain/repository";
import { AccountGrid } from "@/components/account-grid";

export default async function NetWorthPage() {
  const [trend, accounts, holdings] = await Promise.all([getNetWorthTrend(), getAccounts(), getHoldings()]);
  const assets = accounts
    .filter((account) => account.kind !== "credit" && account.kind !== "loan")
    .reduce((sum, account) => sum + Math.max(account.balance, 0), 0);
  const liabilities = accounts
    .filter((account) => account.kind === "credit" || account.kind === "loan")
    .reduce((sum, account) => sum + Math.abs(account.balance), 0);
  const cash = accounts
    .filter((account) => account.kind === "depository")
    .reduce((sum, account) => sum + Math.max(account.balance, 0), 0);
  const invested = holdings.reduce((sum, holding) => sum + holding.marketValue, 0);
  const netWorth = assets - liabilities;
  const metrics = [
    {
      label: "Net worth",
      value: Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
        netWorth
      ),
      change: trend.length > 1 ? `${trend.at(-1)!.label} snapshot loaded` : "Waiting for more snapshots",
      tone: netWorth >= 0 ? ("positive" as const) : ("negative" as const)
    },
    {
      label: "Assets",
      value: Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
        assets
      ),
      change: `${accounts.filter((account) => account.kind !== "credit" && account.kind !== "loan").length} asset accounts`,
      tone: "positive" as const
    },
    {
      label: "Liabilities",
      value: Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
        liabilities
      ),
      change: `${accounts.filter((account) => account.kind === "credit" || account.kind === "loan").length} debt accounts`,
      tone: liabilities > 0 ? ("negative" as const) : ("neutral" as const)
    },
    {
      label: "Cash vs invested",
      value: `${assets ? Math.round((cash / assets) * 100) : 0}% cash`,
      change: Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
        invested
      ) + " invested",
      tone: "neutral" as const
    }
  ];

  return (
    <AppShell title="Net Worth" eyebrow="Assets minus liabilities">
      <section className="stats-grid">
        {metrics.map((metric) => (
          <StatCard key={metric.label} metric={metric} />
        ))}
      </section>
      <section className="chart-grid">
        <TrendChart title="Net worth" points={trend} accent="#6ed8a7" />
        <AccountGrid accounts={accounts} />
      </section>
      <section className="chart-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker">Composition</p>
              <h3>Balance sheet mix</h3>
            </div>
          </div>
          <div className="detail-list">
            <div className="detail-row">
              <span>Cash</span>
              <strong>
                {Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
                  cash
                )}
              </strong>
            </div>
            <div className="detail-row">
              <span>Investments</span>
              <strong>
                {Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
                  invested
                )}
              </strong>
            </div>
            <div className="detail-row">
              <span>Debt</span>
              <strong>
                {Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
                  liabilities
                )}
              </strong>
            </div>
          </div>
        </article>
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker">Snapshot quality</p>
              <h3>Historical coverage</h3>
            </div>
          </div>
          <div className="detail-list">
            <div className="detail-row">
              <span>Snapshots loaded</span>
              <strong>{trend.length}</strong>
            </div>
            <div className="detail-row">
              <span>Latest point</span>
              <strong>{trend.at(-1)?.label ?? "None"}</strong>
            </div>
            <p className="panel-note">
              Net worth snapshots are refreshed after Plaid sync runs, so trend depth will grow automatically as data
              accumulates.
            </p>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
