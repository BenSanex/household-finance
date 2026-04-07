import type { OverviewMetric } from "@/lib/domain/types";

export function StatCard({ metric }: { metric: OverviewMetric }) {
  return (
    <article className="stat-card">
      <p className="stat-label">{metric.label}</p>
      <h3>{metric.value}</h3>
      <p className={`stat-change stat-change-${metric.tone}`}>{metric.change}</p>
    </article>
  );
}
