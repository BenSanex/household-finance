import { AppShell } from "@/components/app-shell";
import { BudgetAssignmentTable } from "@/components/budget-assignment-table";
import { BudgetItemCreator } from "@/components/budget-item-creator";
import { BudgetItemGroups } from "@/components/budget-item-groups";
import { StatCard } from "@/components/stat-card";
import { getBudgetPlannerData } from "@/lib/domain/repository";

export default async function BudgetPage() {
  const planner = await getBudgetPlannerData();
  const allItems = [...planner.fixedExpenses, ...planner.flexibleBuckets, ...planner.savingsGoals];
  const totalPlanned = allItems.reduce((sum, item) => sum + item.targetAmount, 0);
  const totalSpent = allItems.reduce((sum, item) => sum + item.spentAmount, 0);
  const metrics = [
    {
      label: "Planned this month",
      value: Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
        totalPlanned
      ),
      change: `${allItems.length} planned budget item${allItems.length === 1 ? "" : "s"}`,
      tone: "neutral" as const
    },
    {
      label: "Spent against plan",
      value: Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
        totalSpent
      ),
      change: totalPlanned
        ? `${Math.round((totalSpent / totalPlanned) * 100)}% of plan used`
        : "No plan yet",
      tone: totalSpent <= totalPlanned ? ("positive" as const) : ("negative" as const)
    },
    {
      label: "Unassigned transactions",
      value: `${planner.unassignedTransactions.length}`,
      change: planner.unassignedTransactions.length
        ? "Needs manual bucketing or a matcher"
        : "Everything this month is bucketed",
      tone: planner.unassignedTransactions.length ? ("negative" as const) : ("positive" as const)
    },
    {
      label: "Budget structure",
      value: `${planner.fixedExpenses.length}/${planner.flexibleBuckets.length}/${planner.savingsGoals.length}`,
      change: "Fixed / flexible / savings",
      tone: "neutral" as const
    }
  ];

  return (
    <AppShell title="Budget" eyebrow="Planned spending and goals">
      <section className="stats-grid">
        {metrics.map((metric) => (
          <StatCard key={metric.label} metric={metric} />
        ))}
      </section>
      <section className="chart-grid">
        <BudgetItemCreator />
        <article className="callout-card">
          <p className="eyebrow">How this works</p>
          <h3>Budget by real monthly plan, not just category totals.</h3>
          <p>
            Put fixed bills like mortgage or subscriptions in as exact monthly targets. Use flexible buckets for
            groceries and restaurants. Use savings goals for sinking funds or transfers you want to make on purpose.
          </p>
          <p>
            Each budget item can auto-match transactions by payee, account, or category, and anything left over falls
            into the unassigned queue for quick cleanup.
          </p>
        </article>
      </section>
      <section className="triple-grid">
        <BudgetItemGroups
          fixedExpenses={planner.fixedExpenses}
          flexibleBuckets={planner.flexibleBuckets}
          savingsGoals={planner.savingsGoals}
        />
      </section>
      <section className="single-grid">
        <BudgetAssignmentTable rows={planner.unassignedTransactions} items={allItems} />
      </section>
    </AppShell>
  );
}
