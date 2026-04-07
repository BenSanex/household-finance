import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppNav } from "@/components/app-nav";

const navigation = [
  { href: "/app/overview", label: "Overview" },
  { href: "/app/transactions", label: "Transactions" },
  { href: "/app/budget", label: "Budget" },
  { href: "/app/net-worth", label: "Net Worth" },
  { href: "/app/investments", label: "Investments" },
  { href: "/app/settings/accounts", label: "Accounts" }
] satisfies Array<{ href: Route; label: string }>;

export function AppShell({
  title,
  eyebrow,
  children
}: {
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <p className="eyebrow">Household Finance</p>
          <h1 className="sidebar-title">Ben + Genesis</h1>
          <p className="sidebar-copy">
            Shared money cockpit for budgeting, ownership rules, and a tighter net worth loop.
          </p>
        </div>
        <AppNav items={navigation} />
      </aside>
      <main className="main-panel">
        <div className="page-header">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h2>{title}</h2>
          </div>
          <Link className="ghost-button" href="/app/settings/accounts">
            Manage connections
          </Link>
        </div>
        {children}
      </main>
    </div>
  );
}
