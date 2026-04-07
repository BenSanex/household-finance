"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { BudgetItemRow, HouseholdMember, TransactionRow } from "@/lib/domain/types";
import { EmptyState } from "@/components/empty-state";
import { categorySuggestions } from "@/lib/domain/categories";

const ownerOptions: HouseholdMember[] = ["ben", "genesis", "shared"];

type DraftState = {
  category: string;
  member: HouseholdMember;
  budgetItemId: string;
};

type QuickBudgetState = {
  rowId: string;
  name: string;
  type: BudgetItemRow["type"];
  targetAmount: string;
  matcherField: "merchant" | "account" | "category";
  matcherPattern: string;
  notes: string;
};

export function TransactionWorkbench({
  initialRows,
  budgetItems: initialBudgetItems
}: {
  initialRows: TransactionRow[];
  budgetItems: BudgetItemRow[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [budgetItems, setBudgetItems] = useState(initialBudgetItems);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState(
    "Fix the category, who paid, and the budget bucket in one place. Use a real transaction to create a monthly budget item when needed."
  );
  const [filter, setFilter] = useState("");
  const [drafts, setDrafts] = useState<Record<string, DraftState>>(
    Object.fromEntries(
      initialRows.map((row) => [
        row.id,
        {
          category: row.category,
          member: row.member,
          budgetItemId: row.budgetItemId ?? ""
        }
      ])
    )
  );
  const [quickBudget, setQuickBudget] = useState<QuickBudgetState | null>(null);

  const budgetItemsById = new Map(budgetItems.map((item) => [item.id, item]));

  function updateDraft(id: string, patch: Partial<DraftState>) {
    setDrafts((current) => ({
      ...current,
      [id]: {
        ...current[id],
        ...patch
      }
    }));
  }

  function syncRow(id: string, patch: Partial<TransactionRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function openQuickBudget(row: TransactionRow) {
    setQuickBudget({
      rowId: row.id,
      name: row.merchant,
      type: "fixed_expense",
      targetAmount: row.amount.toFixed(2),
      matcherField: "merchant",
      matcherPattern: row.merchant,
      notes: ""
    });
  }

  const visibleRows = rows.filter((row) => {
    if (!filter.trim()) {
      return true;
    }

    const haystack = [row.merchant, row.account, row.category, row.member, row.budgetItem ?? ""].join(" ").toLowerCase();
    return haystack.includes(filter.trim().toLowerCase());
  });

  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Transaction workbench</p>
          <h3>Clean up categories, owner, and budget</h3>
        </div>
        <div className="toolbar-inline">
          <input
            className="compact-input"
            placeholder="Search merchant, category, or budget"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </div>
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Merchant</th>
                <th>Category</th>
                <th>Owner</th>
                <th>Budget</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => {
                const draft = drafts[row.id];
                const categoryValue = draft?.category ?? row.category;
                const memberValue = draft?.member ?? row.member;
                const budgetItemId = draft?.budgetItemId ?? row.budgetItemId ?? "";
                const categoryChanged = categoryValue.trim() !== row.category;
                const ownerChanged = memberValue !== row.member;
                const budgetChanged = budgetItemId !== (row.budgetItemId ?? "");
                const anythingChanged = categoryChanged || ownerChanged || budgetChanged;
                const budgetLabel = budgetItemsById.get(budgetItemId)?.name ?? row.budgetItem ?? "Unassigned";
                const isExpanded = quickBudget?.rowId === row.id;

                return (
                  <Fragment key={row.id}>
                    <tr>
                      <td>{row.date}</td>
                      <td>
                        <strong>{row.merchant}</strong>
                        <span className="table-subcopy">{row.account}</span>
                      </td>
                      <td>
                        <input
                          className="table-select"
                          list={`category-suggestions-${row.id}`}
                          value={categoryValue}
                          onChange={(event) => updateDraft(row.id, { category: event.target.value })}
                          placeholder="Type any category"
                        />
                        <datalist id={`category-suggestions-${row.id}`}>
                          {categorySuggestions.map((option) => (
                            <option key={option} value={option} />
                          ))}
                        </datalist>
                      </td>
                      <td>
                        <select
                          className="table-select capitalize"
                          value={memberValue}
                          onChange={(event) =>
                            updateDraft(row.id, { member: event.target.value as HouseholdMember })
                          }
                        >
                          {ownerOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          className="table-select"
                          value={budgetItemId}
                          onChange={(event) => updateDraft(row.id, { budgetItemId: event.target.value })}
                        >
                          <option value="">No budget item yet</option>
                          {budgetItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                        <span className="table-subcopy">{budgetLabel}</span>
                      </td>
                      <td>
                        {Intl.NumberFormat("en-US", {
                          style: "currency",
                          currency: "USD"
                        }).format(row.amount)}
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            className="primary-button small-button"
                            disabled={isPending || !anythingChanged}
                            onClick={() =>
                              startTransition(async () => {
                                const nextCategory = categoryValue.trim();
                                const nextMember = memberValue;
                                const nextBudgetItemId = budgetItemId || null;

                                if (!nextCategory) {
                                  setMessage(`Category cannot be empty for ${row.merchant}.`);
                                  return;
                                }

                                setMessage(`Saving ${row.merchant}...`);

                                try {
                                  const requests = [];

                                  if (categoryChanged) {
                                    requests.push(
                                      fetch(`/api/transactions/${row.id}/categorize`, {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ category: nextCategory })
                                      }).then(async (response) => ({
                                        kind: "category" as const,
                                        ok: response.ok,
                                        body: await response.json()
                                      }))
                                    );
                                  }

                                  if (ownerChanged) {
                                    requests.push(
                                      fetch(`/api/transactions/${row.id}/assign-owner`, {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ member: nextMember })
                                      }).then(async (response) => ({
                                        kind: "owner" as const,
                                        ok: response.ok,
                                        body: await response.json()
                                      }))
                                    );
                                  }

                                  if (budgetChanged) {
                                    requests.push(
                                      fetch(`/api/transactions/${row.id}/budget-item`, {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ budgetItemId: nextBudgetItemId })
                                      }).then(async (response) => ({
                                        kind: "budget" as const,
                                        ok: response.ok,
                                        body: await response.json()
                                      }))
                                    );
                                  }

                                  const results = await Promise.all(requests);
                                  const failed = results.find((result) => !result.ok);

                                  if (failed) {
                                    setMessage(failed.body.message ?? `Could not save ${row.merchant}.`);
                                    return;
                                  }

                                  const budgetResult = results.find((result) => result.kind === "budget");
                                  syncRow(row.id, {
                                    category: nextCategory,
                                    member: nextMember,
                                    source: "manual",
                                    budgetItemId: nextBudgetItemId,
                                    budgetItem: budgetResult?.body.budgetItemName ?? budgetItemsById.get(budgetItemId)?.name ?? null
                                  });
                                  router.refresh();
                                  setMessage(`Saved changes for ${row.merchant}.`);
                                } catch {
                                  setMessage(`Could not save ${row.merchant}. Please try again.`);
                                }
                              })
                            }
                          >
                            Save changes
                          </button>
                          <button
                            className="ghost-button small-button"
                            disabled={isPending || !anythingChanged}
                            onClick={() =>
                              updateDraft(row.id, {
                                category: row.category,
                                member: row.member,
                                budgetItemId: row.budgetItemId ?? ""
                              })
                            }
                          >
                            Reset
                          </button>
                          <button
                            className="ghost-button small-button"
                            disabled={isPending}
                            onClick={() => (isExpanded ? setQuickBudget(null) : openQuickBudget(row))}
                          >
                            {isExpanded ? "Hide budget helper" : "Make budget from this"}
                          </button>
                          {anythingChanged ? <span className="pill pill-needs_update">unsaved</span> : null}
                        </div>
                      </td>
                    </tr>
                    {isExpanded ? (
                      <tr>
                        <td colSpan={7}>
                          <div className="inline-editor">
                            <div>
                              <p className="panel-kicker">Budget helper</p>
                              <h4>Turn {row.merchant} into a monthly plan</h4>
                              <p className="panel-note">
                                Start from a real transaction. Save it as a fixed bill, flexible bucket, or savings
                                goal, then this transaction gets assigned immediately.
                              </p>
                            </div>
                            <div className="rule-form inline-editor-form">
                              <label>
                                Budget name
                                <input
                                  value={quickBudget.name}
                                  onChange={(event) =>
                                    setQuickBudget((current) =>
                                      current ? { ...current, name: event.target.value } : current
                                    )
                                  }
                                />
                              </label>
                              <label>
                                Budget type
                                <select
                                  className="table-select"
                                  value={quickBudget.type}
                                  onChange={(event) =>
                                    setQuickBudget((current) =>
                                      current
                                        ? { ...current, type: event.target.value as BudgetItemRow["type"] }
                                        : current
                                    )
                                  }
                                >
                                  <option value="fixed_expense">Fixed expense</option>
                                  <option value="flexible">Flexible bucket</option>
                                  <option value="savings_goal">Savings goal</option>
                                </select>
                              </label>
                              <label>
                                Monthly target
                                <input
                                  inputMode="decimal"
                                  value={quickBudget.targetAmount}
                                  onChange={(event) =>
                                    setQuickBudget((current) =>
                                      current ? { ...current, targetAmount: event.target.value } : current
                                    )
                                  }
                                />
                              </label>
                              <label>
                                Auto-match by
                                <select
                                  className="table-select"
                                  value={quickBudget.matcherField}
                                  onChange={(event) =>
                                    setQuickBudget((current) =>
                                      current
                                        ? {
                                            ...current,
                                            matcherField: event.target.value as QuickBudgetState["matcherField"]
                                          }
                                        : current
                                    )
                                  }
                                >
                                  <option value="merchant">Payee / merchant</option>
                                  <option value="account">Account</option>
                                  <option value="category">Category</option>
                                </select>
                              </label>
                              <label>
                                Match text
                                <input
                                  list={quickBudget.matcherField === "category" ? "inline-budget-category-suggestions" : undefined}
                                  value={quickBudget.matcherPattern}
                                  onChange={(event) =>
                                    setQuickBudget((current) =>
                                      current ? { ...current, matcherPattern: event.target.value } : current
                                    )
                                  }
                                />
                              </label>
                              <label>
                                Notes
                                <input
                                  placeholder="Optional reminder"
                                  value={quickBudget.notes}
                                  onChange={(event) =>
                                    setQuickBudget((current) =>
                                      current ? { ...current, notes: event.target.value } : current
                                    )
                                  }
                                />
                              </label>
                            </div>
                            <datalist id="inline-budget-category-suggestions">
                              {categorySuggestions.map((option) => (
                                <option key={option} value={option} />
                              ))}
                            </datalist>
                            <div className="table-actions">
                              <button
                                className="primary-button small-button"
                                disabled={
                                  isPending ||
                                  !quickBudget.name.trim() ||
                                  !(Number(quickBudget.targetAmount) > 0)
                                }
                                onClick={() =>
                                  startTransition(async () => {
                                    if (!quickBudget) {
                                      return;
                                    }

                                    setMessage(`Creating a budget item from ${row.merchant}...`);

                                    try {
                                      const createResponse = await fetch("/api/budget/items", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          name: quickBudget.name,
                                          type: quickBudget.type,
                                          targetAmount: Number(quickBudget.targetAmount),
                                          matcherField: quickBudget.matcherField,
                                          matcherPattern: quickBudget.matcherPattern.trim() || undefined,
                                          notes: quickBudget.notes.trim() || undefined
                                        })
                                      });
                                      const createResult = await createResponse.json();

                                      if (!createResponse.ok) {
                                        setMessage(createResult.message ?? `Could not create a budget item for ${row.merchant}.`);
                                        return;
                                      }

                                      const assignResponse = await fetch(`/api/transactions/${row.id}/budget-item`, {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ budgetItemId: createResult.item.id })
                                      });
                                      const assignResult = await assignResponse.json();

                                      if (!assignResponse.ok) {
                                        setMessage(assignResult.message ?? `Created the budget item, but could not assign ${row.merchant}.`);
                                        return;
                                      }

                                      const newItem: BudgetItemRow = {
                                        id: createResult.item.id,
                                        name: createResult.item.name,
                                        type: createResult.item.type,
                                        targetAmount: Number(createResult.item.targetAmount),
                                        spentAmount: row.amount,
                                        remainingAmount: Number(createResult.item.targetAmount) - row.amount,
                                        progress: row.amount / Number(createResult.item.targetAmount),
                                        transactionCount: 1,
                                        matcherSummary:
                                          quickBudget.matcherPattern.trim()
                                            ? [`${quickBudget.matcherField}: ${quickBudget.matcherPattern.trim()}`]
                                            : [],
                                        notes: createResult.item.notes ?? null
                                      };

                                      setBudgetItems((current) =>
                                        [...current, newItem].sort((left, right) => left.name.localeCompare(right.name))
                                      );
                                      updateDraft(row.id, { budgetItemId: createResult.item.id });
                                      syncRow(row.id, {
                                        budgetItemId: createResult.item.id,
                                        budgetItem: assignResult.budgetItemName ?? createResult.item.name
                                      });
                                      router.refresh();
                                      setQuickBudget(null);
                                      setMessage(`Created ${createResult.item.name} and assigned ${row.merchant}.`);
                                    } catch {
                                      setMessage(`Could not create a budget item from ${row.merchant} right now.`);
                                    }
                                  })
                                }
                              >
                                Save and assign
                              </button>
                              <button className="ghost-button small-button" disabled={isPending} onClick={() => setQuickBudget(null)}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          kicker="No workbench rows"
          title="There are no posted transactions to edit yet."
          message="Link an institution and run a sync to start categorizing, assigning ownership, and mapping spending into the budget."
        />
      )}
      {rows.length && !visibleRows.length ? (
        <div className="empty-inline">
          <p className="panel-note">No transactions match that search.</p>
        </div>
      ) : null}
      <p className="panel-note">{message}</p>
    </article>
  );
}
