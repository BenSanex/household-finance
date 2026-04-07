"use client";

import { useState, useTransition } from "react";
import { categorySuggestions } from "@/lib/domain/categories";

const templates = [
  {
    label: "Target to Genesis",
    name: "Target to Genesis",
    field: "merchant",
    pattern: "Target",
    assignMember: "genesis",
    normalizedCategory: "Shopping"
  },
  {
    label: "Costco shared groceries",
    name: "Costco groceries",
    field: "merchant",
    pattern: "Costco",
    assignMember: "shared",
    normalizedCategory: "Groceries"
  },
  {
    label: "Amazon kids",
    name: "Amazon kids",
    field: "merchant",
    pattern: "Amazon",
    assignMember: "shared",
    normalizedCategory: "Kids"
  }
] as const;

export function RuleBuilder() {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("Build a simple rule so future transactions categorize themselves.");
  const [form, setForm] = useState({
    name: "",
    field: "merchant",
    pattern: "",
    assignMember: "shared",
    normalizedCategory: ""
  });
  const canSubmit = form.pattern.trim().length > 0;

  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <p className="panel-kicker">Rule builder</p>
          <h3>Make repeat spending automatic</h3>
        </div>
      </div>
      <div className="chip-row">
        {templates.map((template) => (
          <button
            key={template.label}
            className="ghost-button small-button"
            type="button"
            onClick={() => setForm({ ...template })}
          >
            {template.label}
          </button>
        ))}
      </div>
      <div className="rule-form">
        <label>
          Rule name
          <input
            value={form.name}
            placeholder="Optional, for example Costco groceries"
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </label>
        <label>
          Match this part
          <select
            className="table-select"
            value={form.field}
            onChange={(event) => setForm((current) => ({ ...current, field: event.target.value }))}
          >
            <option value="merchant">Merchant</option>
            <option value="account">Account</option>
            <option value="category">Category</option>
          </select>
        </label>
        <label>
          When it contains
          <input
            value={form.pattern}
            placeholder="Target, Costco, Chase, daycare..."
            onChange={(event) => setForm((current) => ({ ...current, pattern: event.target.value }))}
          />
        </label>
        <label>
          Assign this to
          <select
            className="table-select capitalize"
            value={form.assignMember}
            onChange={(event) => setForm((current) => ({ ...current, assignMember: event.target.value }))}
          >
            <option value="ben">ben</option>
            <option value="genesis">genesis</option>
            <option value="shared">shared</option>
          </select>
        </label>
        <label>
          Save as category
          <input
            list="rule-category-suggestions"
            value={form.normalizedCategory}
            placeholder="Type any category or leave blank"
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                normalizedCategory: event.target.value
              }))
            }
          />
          <datalist id="rule-category-suggestions">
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
            setMessage("Saving rule...");
            try {
              const response = await fetch("/api/rules", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...form,
                  name: form.name.trim() || `${form.field}: ${form.pattern.trim()}`,
                  normalizedCategory: form.normalizedCategory.trim() || undefined
                })
              });
              const result = await response.json();
              setMessage(
                response.ok
                  ? result.persisted
                    ? `Saved rule: ${result.rule.name}`
                    : result.message
                  : result.message ?? "Rule creation failed."
              );
              if (response.ok) {
                setForm({
                  name: "",
                  field: "merchant",
                  pattern: "",
                  assignMember: "shared",
                  normalizedCategory: ""
                });
              }
            } catch {
              setMessage("Could not save this rule right now. Please try again.");
            }
          })
        }
      >
        Save rule
      </button>
      <p className="panel-note">{message}</p>
    </article>
  );
}
