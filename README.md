# Household Finance

Private household finance app scaffold for replacing Simplifi-style subscription software with a Plaid-powered setup you own.

## Included

- Next.js app-router web app under `src/app`
- Prisma schema for household users, institution connections, accounts, transactions, rules, holdings, and net worth snapshots
- Passwordless sign-in scaffold with one-time codes
- Plaid API routes for link token creation, public token exchange, and webhook ingestion
- Dashboard shell for overview, transactions, budget, net worth, investments, and account settings
- Fly.io deployment config

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL`, `SESSION_SECRET`, and Plaid credentials.
3. Install dependencies with `bun install` or `npm install`.
4. Generate Prisma client: `bun run prisma:generate`
5. Run migrations: `bun run prisma:migrate`
6. Start the app: `bun run dev`

## Current state

- UI pages are functional and now render live Prisma-backed household, transaction, rule, account, holding, and Plaid connection data.
- Plaid Link, public token exchange, sync, webhook status updates, and Prisma persistence are wired end-to-end.
- If `RESEND_API_KEY` is missing, one-time sign-in codes are logged on the server instead of emailed.

## TODO

1. Add authenticated household scoping instead of relying on the first seeded household.
2. Add background or scheduled Plaid sync execution instead of manual `POST /api/plaid/sync`.
3. Expand webhook handling beyond connection status changes so transaction refreshes can be driven by Plaid events.
4. Add recurring transaction detection, merchant cleanup, and richer budget target management instead of inferred category budgets.
5. Add pagination and filtering on the transactions page before large ledgers make the current all-rows load too heavy.
6. Add connection repair and update-mode flows in the accounts page for institutions that need re-authentication.
7. Verify institution support and sync quality for Old Second, Vanguard, Fidelity, Robinhood, Chase, Citi, and Discover in the intended Plaid environment.
8. Add tests for Plaid client sync behavior, repository queries, and the mutation routes that write transaction/category/rule changes.

## Recent implementation notes

- Dashboard and page data now come from `src/lib/domain/live-repository.ts` instead of deterministic sample loaders.
- Transactions, rules, accounts, holdings, connections, and net worth snapshots are persisted through Prisma models in `prisma/schema.prisma`.
- The app pages include live empty states and operational summaries so they stay useful before and after the first Plaid sync.
