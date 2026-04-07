import type { TrendPoint } from "@/lib/domain/types";

function buildPath(points: TrendPoint[]) {
  const max = Math.max(...points.map((point) => point.value));
  const min = Math.min(...points.map((point) => point.value));
  const range = max - min || 1;

  return points
    .map((point, index) => {
      const x = (index / (points.length - 1 || 1)) * 100;
      const y = 100 - ((point.value - min) / range) * 100;
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

export function TrendChart({
  title,
  points,
  accent
}: {
  title: string;
  points: TrendPoint[];
  accent: string;
}) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">{title}</p>
          <h3>Six month trend</h3>
        </div>
      </div>
      <svg className="trend-chart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={title}>
        <path d={buildPath(points)} fill="none" stroke={accent} strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="trend-labels">
        {points.map((point) => (
          <div key={point.label}>
            <span>{point.label}</span>
            <strong>{Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(point.value)}</strong>
          </div>
        ))}
      </div>
    </article>
  );
}
