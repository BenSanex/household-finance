import type { ConnectionRow } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

export function ConnectionsTable({ connections }: { connections: ConnectionRow[] }) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Plaid connections</p>
          <h3>Institution sync health</h3>
        </div>
      </div>
      {connections.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Institution</th>
                <th>Status</th>
                <th>Accounts</th>
                <th>Last sync</th>
                <th>Last webhook</th>
              </tr>
            </thead>
            <tbody>
              {connections.map((connection) => (
                <tr key={connection.id}>
                  <td>
                    <strong>{connection.institution}</strong>
                  </td>
                  <td>
                    <span className={`pill pill-${connection.status}`}>{connection.status.replace("_", " ")}</span>
                  </td>
                  <td>
                    {connection.accountCount} linked
                    <span className="table-subcopy">{connection.accountsLabel}</span>
                  </td>
                  <td>{connection.lastSyncAt ?? "Never"}</td>
                  <td>{connection.lastWebhookAt ?? "Not yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          kicker="No connections"
          title="Connect a bank or brokerage to start syncing."
          message="Once a Plaid item is linked, account health and sync timing will show up here."
        />
      )}
    </article>
  );
}
