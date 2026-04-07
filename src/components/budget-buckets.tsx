import type { BudgetBucket } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

function formatCurrency(amount: number) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(amount);
}

export function BudgetBuckets({ buckets }: { buckets: BudgetBucket[] }) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Monthly budgets</p>
          <h3>Category guardrails</h3>
        </div>
      </div>
      {buckets.length ? (
        <div className="bucket-stack">
          {buckets.map((bucket) => {
            const progress = Math.min(bucket.spent / bucket.budget, 1.25);
            return (
              <div key={bucket.category} className="bucket-card">
                <div className="bucket-head">
                  <div>
                    <strong>{bucket.category}</strong>
                    <span>
                      {formatCurrency(bucket.spent)} of {formatCurrency(bucket.budget)}
                    </span>
                  </div>
                  <span className={progress > 1 ? "pill pill-alert" : "pill"}>
                    {Math.round(progress * 100)}%
                  </span>
                </div>
                <div className="bucket-bar">
                  <span style={{ width: `${Math.min(progress * 100, 100)}%` }} />
                </div>
                <div className="owner-split">
                  <small>Ben {Math.round(bucket.ownerMix.ben * 100)}%</small>
                  <small>Genesis {Math.round(bucket.ownerMix.genesis * 100)}%</small>
                  <small>Shared {Math.round(bucket.ownerMix.shared * 100)}%</small>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          kicker="No budget data"
          title="No categorized spending this month yet."
          message="Budget buckets populate from synced posted transactions once Plaid data is available."
        />
      )}
    </article>
  );
}
