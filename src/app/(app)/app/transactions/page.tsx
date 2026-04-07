import { AppShell } from "@/components/app-shell";
import { RuleBuilder } from "@/components/rule-builder";
import { RulesTable } from "@/components/rules-table";
import { StatCard } from "@/components/stat-card";
import { TransactionTable } from "@/components/transaction-table";
import { TransactionWorkbench } from "@/components/transaction-workbench";
import { getBudgetPlannerData, getRecentTransactions, getRules } from "@/lib/domain/repository";

export default async function TransactionsPage() {
  const [transactions, rules, planner] = await Promise.all([
    getRecentTransactions(),
    getRules(),
    getBudgetPlannerData()
  ]);
  const budgetItems = [...planner.fixedExpenses, ...planner.flexibleBuckets, ...planner.savingsGoals];
  const uncategorized = transactions.filter((transaction) => transaction.category === "Uncategorized").length;
  const manual = transactions.filter((transaction) => transaction.source === "manual").length;
  const shared = transactions.filter((transaction) => transaction.member === "shared").length;
  const metrics = [
    {
      label: "Transactions",
      value: `${transactions.length}`,
      change: transactions.length ? "Posted Plaid transactions in the workbench" : "No synced transactions yet",
      tone: "neutral" as const
    },
    {
      label: "Uncategorized",
      value: `${uncategorized}`,
      change: uncategorized ? "Needs rule coverage or manual cleanup" : "Category coverage is clean",
      tone: uncategorized ? ("negative" as const) : ("positive" as const)
    },
    {
      label: "Manual overrides",
      value: `${manual}`,
      change: manual ? "Transactions touched by a person" : "Everything is still rule-assigned",
      tone: "neutral" as const
    },
    {
      label: "Shared transactions",
      value: `${shared}`,
      change: transactions.length ? `${Math.round((shared / transactions.length) * 100)}% of visible ledger` : "No ledger mix yet",
      tone: "neutral" as const
    }
  ];

  return (
    <AppShell title="Transactions" eyebrow="Budgeting core">
      <section className="stats-grid">
        {metrics.map((metric) => (
          <StatCard key={metric.label} metric={metric} />
        ))}
      </section>
      <section className="chart-grid">
        <TransactionWorkbench initialRows={transactions} budgetItems={budgetItems} />
        <RuleBuilder />
      </section>
      <section className="single-grid">
        <TransactionTable rows={transactions} />
      </section>
      <section className="single-grid">
        <RulesTable rules={rules} />
      </section>
    </AppShell>
  );
}
