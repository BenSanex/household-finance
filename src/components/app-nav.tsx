"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppNav({
  items
}: {
  items: Array<{ href: Route; label: string }>;
}) {
  const pathname = usePathname();

  return (
    <nav className="nav">
      {items.map((item) => {
        const active = pathname === item.href;

        return (
          <Link key={item.href} className={`nav-link ${active ? "nav-link-active" : ""}`} href={item.href}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
