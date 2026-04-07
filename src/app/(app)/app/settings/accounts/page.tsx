import { AccountGrid } from "@/components/account-grid";
import { AppShell } from "@/components/app-shell";
import { ConnectionsTable } from "@/components/connections-table";
import { PlaidLinkLauncher } from "@/components/plaid-link-launcher";
import { StatCard } from "@/components/stat-card";
import { getAccounts, getConnections } from "@/lib/domain/repository";

export default async function AccountsPage() {
  const [accounts, connections] = await Promise.all([getAccounts(), getConnections()]);
  const healthy = connections.filter((connection) => connection.status === "healthy").length;
  const attention = connections.filter((connection) => connection.status !== "healthy").length;
  const metrics = [
    {
      label: "Connections",
      value: `${connections.length}`,
      change: healthy ? `${healthy} healthy` : "No healthy connections yet",
      tone: healthy ? ("positive" as const) : ("neutral" as const)
    },
    {
      label: "Needs attention",
      value: `${attention}`,
      change: attention ? "Needs update, syncing, or error state present" : "All connections healthy",
      tone: attention ? ("negative" as const) : ("positive" as const)
    },
    {
      label: "Accounts linked",
      value: `${accounts.length}`,
      change: `${accounts.filter((account) => account.kind === "investment").length} investment account${accounts.filter((account) => account.kind === "investment").length === 1 ? "" : "s"}`,
      tone: "neutral" as const
    },
    {
      label: "Plaid sync surface",
      value: `${connections.reduce((sum, connection) => sum + connection.accountCount, 0)}`,
      change: "Active accounts reported by connected institutions",
      tone: "neutral" as const
    }
  ];

  return (
    <AppShell title="Accounts" eyebrow="Connection management">
      <section className="stats-grid">
        {metrics.map((metric) => (
          <StatCard key={metric.label} metric={metric} />
        ))}
      </section>
      <section className="chart-grid">
        <AccountGrid accounts={accounts} />
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker">Plaid setup</p>
              <h3>Link institutions</h3>
            </div>
          </div>
          <PlaidLinkLauncher />
          <div className="checklist">
            <p>Verify before calling this production-ready:</p>
            <ul>
              <li>Old Second institution search + login flow</li>
              <li>Chase, Citi, Discover credit card coverage</li>
              <li>Fidelity, Vanguard, and Robinhood investment sync health</li>
              <li>Update mode and MFA recovery</li>
            </ul>
          </div>
          <div className="checklist">
            <p>Sandbox shortcut for development:</p>
            <ul>
              <li>`POST /api/plaid/sandbox-connect` with `user_good` / `pass_good`</li>
              <li>Default institution is `ins_109508`</li>
            </ul>
          </div>
        </article>
      </section>
      <section className="single-grid">
        <ConnectionsTable connections={connections} />
      </section>
    </AppShell>
  );
}
