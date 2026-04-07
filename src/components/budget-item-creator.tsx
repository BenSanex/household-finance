"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { categorySuggestions } from "@/lib/domain/categories";

const typeCopy = {
  fixed_expense: "Fixed expense",
  flexible: "Flexible bucket",
  savings_goal: "Savings goal"
} as const;

export function BudgetItemCreator() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("Create a bill, spending bucket, or savings goal.");
  const [form, setForm] = useState({
    name: "",
    type: "fixed_expense",
    targetAmount: "",
    notes: "",
    matcherField: "merchant",
    matcherPattern: ""
  });

  const canSubmit = form.name.trim() && Number(form.targetAmount) > 0;

  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Budget planner</p>
          <h3>Add expected monthly spending</h3>
        </div>
      </div>
      <div className="rule-form">
        <label>
          Budget name
          <input
            value={form.name}
            placeholder="Mortgage, Groceries, Emergency fund..."
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </label>
        <label>
          Budget type
          <select
            className="table-select"
            value={form.type}
            onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}
          >
            {Object.entries(typeCopy).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Monthly target
          <input
            value={form.targetAmount}
            inputMode="decimal"
            placeholder="250"
            onChange={(event) => setForm((current) => ({ ...current, targetAmount: event.target.value }))}
          />
        </label>
        <label>
          Notes
          <input
            value={form.notes}
            placeholder="Optional reminder or goal description"
            onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
          />
        </label>
        <label>
          Auto-match by
          <select
            className="table-select"
            value={form.matcherField}
            onChange={(event) => setForm((current) => ({ ...current, matcherField: event.target.value }))}
          >
            <option value="merchant">Payee / merchant</option>
            <option value="account">Account</option>
            <option value="category">Category</option>
          </select>
        </label>
        <label>
          Match text
          <input
            list={form.matcherField === "category" ? "budget-category-suggestions" : undefined}
            value={form.matcherPattern}
            placeholder="Optional. Example: Spotify, Mortgage, Groceries"
            onChange={(event) => setForm((current) => ({ ...current, matcherPattern: event.target.value }))}
          />
          <datalist id="budget-category-suggestions">
            {categorySuggestions.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </label>
      </div>
      <button
        className="primary-button"
        disabled={isPending || !canSubmit}
        onClick={() =>
          startTransition(async () => {
            setMessage("Saving budget item...");
            try {
              const response = await fetch("/api/budget/items", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...form,
                  targetAmount: Number(form.targetAmount),
                  notes: form.notes.trim() || undefined,
                  matcherPattern: form.matcherPattern.trim() || undefined
                })
              });
              const result = await response.json();
              setMessage(response.ok ? `Saved ${result.item.name}.` : result.message ?? "Could not save budget item.");
              if (response.ok) {
                setForm({
                  name: "",
                  type: "fixed_expense",
                  targetAmount: "",
                  notes: "",
                  matcherField: "merchant",
                  matcherPattern: ""
                });
                router.refresh();
              }
            } catch {
              setMessage("Could not save budget item right now.");
            }
          })
        }
      >
        Save budget item
      </button>
      <p className="panel-note">{message}</p>
    </article>
  );
}
