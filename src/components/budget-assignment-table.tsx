"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { BudgetAssignmentRow, BudgetItemRow } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";

function formatCurrency(value: number) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

export function BudgetAssignmentTable({
  rows,
  items
}: {
  rows: BudgetAssignmentRow[];
  items: BudgetItemRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("Unassigned spending shows up here until you bucket it or add an auto-match.");
  const [drafts, setDrafts] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((row) => [row.id, row.budgetItemId ?? ""]))
  );

  if (!rows.length) {
    return (
      <article className="panel">
        <div className="panel-header">
          <div>
            <p className="panel-kicker">Transaction bucketer</p>
            <h3>Unassigned spending</h3>
          </div>
        </div>
        <EmptyState
          kicker="All caught up"
          title="Everything this month is already bucketed."
          message="As new transactions arrive, anything without a budget assignment will appear here."
        />
      </article>
    );
  }

  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Transaction bucketer</p>
          <h3>Unassigned spending</h3>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Merchant</th>
              <th>Category</th>
              <th>Amount</th>
              <th>Budget item</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.date}</td>
                <td>
                  <strong>{row.merchant}</strong>
                  <span className="table-subcopy">{row.account}</span>
                </td>
                <td>{row.category}</td>
                <td>{formatCurrency(row.amount)}</td>
                <td>
                  <select
                    className="table-select"
                    value={drafts[row.id] ?? ""}
                    onChange={(event) =>
                      setDrafts((current) => ({
                        ...current,
                        [row.id]: event.target.value
                      }))
                    }
                  >
                    <option value="">Choose a budget item</option>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <button
                    className="primary-button small-button"
                    disabled={isPending || !drafts[row.id]}
                    onClick={() =>
                      startTransition(async () => {
                        try {
                          const response = await fetch(`/api/transactions/${row.id}/budget-item`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ budgetItemId: drafts[row.id] || null })
                          });
                          const result = await response.json();
                          setMessage(response.ok ? `Assigned ${row.merchant} to ${result.budgetItemName}.` : result.message);
                          if (response.ok) {
                            router.refresh();
                          }
                        } catch {
                          setMessage(`Could not assign ${row.merchant} right now.`);
                        }
                      })
                    }
                  >
                    Assign
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="panel-note">{message}</p>
    </article>
  );
}
