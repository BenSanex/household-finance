import { AccountGrid } from "@/components/account-grid";
import { AppShell } from "@/components/app-shell";
import { BudgetBuckets } from "@/components/budget-buckets";
import { FlowChart } from "@/components/flow-chart";
import { StatCard } from "@/components/stat-card";
import { TransactionTable } from "@/components/transaction-table";
import { TrendChart } from "@/components/trend-chart";
import { getDashboardData } from "@/lib/domain/repository";

export default async function OverviewPage() {
  const data = await getDashboardData();

  return (
    <AppShell title="Overview" eyebrow="Live household snapshot">
      <section className="stats-grid">
        {data.metrics.map((metric) => (
          <StatCard key={metric.label} metric={metric} />
        ))}
      </section>
      <section className="chart-grid">
        <TrendChart title="Net worth" points={data.netWorthTrend} accent="#6bb7ff" />
        <TrendChart title="Spending" points={data.spendingTrend} accent="#f46d75" />
      </section>
      <section className="single-grid">
        <FlowChart nodes={data.flow.nodes} edges={data.flow.edges} />
      </section>
      <section className="chart-grid">
        <BudgetBuckets buckets={data.budgetBuckets} />
        <AccountGrid accounts={data.accounts} />
      </section>
      <section className="single-grid">
        <TransactionTable rows={data.recentTransactions} />
      </section>
    </AppShell>
  );
}
