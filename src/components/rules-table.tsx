import type { RuleRow } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

export function RulesTable({ rules }: { rules: RuleRow[] }) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Rules</p>
          <h3>Attribution and category automations</h3>
        </div>
      </div>
      {rules.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Match</th>
                <th>Category</th>
                <th>Owner</th>
                <th>Priority</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id}>
                  <td>
                    <strong>{rule.name}</strong>
                    <span className="table-subcopy">
                      {rule.field} {rule.operator} "{rule.pattern}"
                    </span>
                  </td>
                  <td>
                    <span className={rule.active ? "pill pill-healthy" : "pill"}>{rule.active ? "active" : "paused"}</span>
                  </td>
                  <td>{rule.normalizedCategory ?? "Leave unchanged"}</td>
                  <td className="capitalize">{rule.assignMember ?? "unchanged"}</td>
                  <td>{rule.priority}</td>
                  <td>{rule.updatedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          kicker="No rules"
          title="Rules are still empty."
          message="Create merchant, account, or category rules to automatically assign ownership and normalized categories."
        />
      )}
    </article>
  );
}
