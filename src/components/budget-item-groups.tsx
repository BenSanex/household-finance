import type { BudgetItemRow } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

function formatCurrency(value: number) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function Group({
  title,
  kicker,
  items
}: {
  title: string;
  kicker: string;
  items: BudgetItemRow[];
}) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">{kicker}</p>
          <h3>{title}</h3>
        </div>
      </div>
      {items.length ? (
        <div className="bucket-stack">
          {items.map((item) => (
            <div key={item.id} className="bucket-card">
              <div className="bucket-head">
                <div>
                  <strong>{item.name}</strong>
                  <span>
                    {formatCurrency(item.spentAmount)} of {formatCurrency(item.targetAmount)}
                  </span>
                </div>
                <span className={item.progress > 1 ? "pill pill-alert" : "pill"}>
                  {Math.round(item.progress * 100)}%
                </span>
              </div>
              <div className="bucket-bar">
                <span style={{ width: `${Math.min(item.progress * 100, 100)}%` }} />
              </div>
              <div className="detail-list compact-list">
                <div className="detail-row">
                  <span>Remaining</span>
                  <strong>{formatCurrency(item.remainingAmount)}</strong>
                </div>
                <div className="detail-row">
                  <span>Transactions this month</span>
                  <strong>{item.transactionCount}</strong>
                </div>
                {item.matcherSummary.length ? (
                  <div className="detail-row">
                    <span>Auto-match</span>
                    <strong>{item.matcherSummary.join(", ")}</strong>
                  </div>
                ) : null}
                {item.notes ? (
                  <p className="panel-note">{item.notes}</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          kicker="Nothing here yet"
          title={`No ${title.toLowerCase()} yet.`}
          message="Add one from the planner so future transactions can fall into place automatically."
        />
      )}
    </article>
  );
}

export function BudgetItemGroups({
  fixedExpenses,
  flexibleBuckets,
  savingsGoals
}: {
  fixedExpenses: BudgetItemRow[];
  flexibleBuckets: BudgetItemRow[];
  savingsGoals: BudgetItemRow[];
}) {
  return (
    <>
      <Group kicker="Bills" title="Fixed expenses" items={fixedExpenses} />
      <Group kicker="Spending" title="Flexible buckets" items={flexibleBuckets} />
      <Group kicker="Goals" title="Savings goals" items={savingsGoals} />
    </>
  );
}
