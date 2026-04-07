"use client";

import { sankey, sankeyLinkHorizontal } from "d3-sankey";
import type {
  SankeyGraph,
  SankeyLink,
  SankeyNode
} from "d3-sankey";
import type { FlowEdge, FlowNode } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

const WIDTH = 1180;
const HEIGHT = 420;

type ChartNode = FlowNode & {
  index: number;
};

type ChartLink = FlowEdge & {
  source: string;
  target: string;
  value: number;
};

function formatCurrency(amount: number) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(amount);
}

function buildGraph(nodes: FlowNode[], edges: FlowEdge[]) {
  const graph: SankeyGraph<ChartNode, ChartLink> = {
    nodes: nodes.map((node, index) => ({ ...node, index })),
    links: edges.map((edge) => ({
      ...edge,
      source: edge.from,
      target: edge.to,
      value: edge.amount
    }))
  };

  return sankey<ChartNode, ChartLink>()
    .nodeId((node) => node.id)
    .nodeWidth(22)
    .nodePadding(24)
    .extent([
      [10, 20],
      [WIDTH - 10, HEIGHT - 20]
    ])(graph);
}

export function FlowChart({
  nodes,
  edges
}: {
  nodes: FlowNode[];
  edges: FlowEdge[];
}) {
  if (!nodes.length || !edges.length) {
    return (
      <article className="panel">
        <div className="panel-header">
          <div>
            <p className="panel-kicker">Flow View</p>
            <h3>Income to outcomes</h3>
          </div>
        </div>
        <EmptyState
          kicker="No flow yet"
          title="Recent income and spending are not available."
          message="The Sankey view appears after synced transactions cover at least one month of activity."
        />
      </article>
    );
  }

  const graph = buildGraph(nodes, edges);
  const linkPath = sankeyLinkHorizontal<ChartNode, ChartLink>();

  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Flow View</p>
          <h3>Income to outcomes</h3>
        </div>
        <p className="panel-note">Income routed through spender, category, and subcategory over the last 30 days.</p>
      </div>
      <div className="sankey-wrap">
        <svg
          className="sankey-chart"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Household income flow Sankey diagram"
        >
          <defs>
            {graph.links.map((link, index) => {
              const source = link.source as SankeyNode<ChartNode, ChartLink>;
              const target = link.target as SankeyNode<ChartNode, ChartLink>;

              return (
                <linearGradient
                  key={index}
                  id={`sankey-gradient-${index}`}
                  gradientUnits="userSpaceOnUse"
                  x1={source.x1}
                  x2={target.x0}
                  y1={0}
                  y2={0}
                >
                  <stop offset="0%" stopColor={source.color} stopOpacity="0.55" />
                  <stop offset="100%" stopColor={target.color} stopOpacity="0.8" />
                </linearGradient>
              );
            })}
          </defs>

          <g className="sankey-links">
            {graph.links.map((link, index) => (
              <path
                key={index}
                d={linkPath(link) ?? ""}
                fill="none"
                stroke={`url(#sankey-gradient-${index})`}
                strokeOpacity={0.9}
                strokeWidth={Math.max(link.width ?? 0, 1)}
                strokeLinecap="round"
              />
            ))}
          </g>

          <g className="sankey-nodes">
            {graph.nodes.map((node) => {
              const isLeftAligned = (node.x0 ?? 0) < WIDTH / 2;
              const labelX = isLeftAligned ? (node.x1 ?? 0) + 12 : (node.x0 ?? 0) - 12;
              const labelAnchor = isLeftAligned ? "start" : "end";

              return (
                <g key={node.id}>
                  <rect
                    x={node.x0}
                    y={node.y0}
                    width={(node.x1 ?? 0) - (node.x0 ?? 0)}
                    height={Math.max((node.y1 ?? 0) - (node.y0 ?? 0), 8)}
                    rx={10}
                    fill={node.color}
                    fillOpacity={0.95}
                  />
                  <text
                    x={labelX}
                    y={(node.y0 ?? 0) + 4}
                    textAnchor={labelAnchor}
                    className="sankey-label"
                  >
                    <tspan x={labelX} dy="0">
                      {node.label}
                    </tspan>
                    <tspan x={labelX} dy="1.25em" className="sankey-value">
                      {formatCurrency(node.amount)}
                    </tspan>
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </article>
  );
}
