# Household Finance

Private household finance app for replacing Simplifi-style subscription software with a Plaid-backed setup you control.

It is a Next.js App Router app with Prisma/Postgres for persistence, Plaid for account and transaction sync, and a lightweight passwordless login flow for Ben and Genesis.

## Stack

- Next.js 15
- React 19
- TypeScript
- Prisma
- PostgreSQL
- Plaid
- Resend for email delivery
- Fly.io for hosting
- Bun for local development and scripts

## What It Does

- Links institutions through Plaid Link
- Syncs accounts, transactions, and investment holdings into Postgres
- Tracks ownership attribution across `ben`, `genesis`, and `shared`
- Supports rules for category and owner assignment
- Supports budget items for:
  - fixed expenses
  - flexible spending buckets
  - savings goals
- Auto-assigns transactions into budget items by merchant, account, or category
- Shows overview, transaction, budget, net worth, investments, and account status pages

## Running Locally

### Prerequisites

- Bun installed
- A PostgreSQL database
- Plaid credentials

### Environment

Copy [`.env.example`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/.env.example) to `.env.local` and fill in the values.

Required variables:

- `DATABASE_URL`
- `DIRECT_URL`
- `APP_URL`
- `SESSION_SECRET`
- `PLAID_CLIENT_ID`
- `PLAID_SECRET`
- `PLAID_ENV`
- `PLAID_WEBHOOK_URL`
- `PLAID_PRODUCTS`

Optional variables:

- `RESEND_API_KEY`
- `EMAIL_FROM`

If Resend is not configured, login codes are logged to the server console instead of being emailed.

### First-Time Setup

```bash
bun install
bun run prisma:generate
bun run prisma:migrate
bun run dev
```

Then open `http://localhost:3000`.

### Useful Commands

```bash
bun run dev
bun run build
bun run start
bun run typecheck
bun run prisma:generate
bun run prisma:migrate
```

## Login Model

- The app bootstraps a default household named `Ben + Genesis`
- It ensures two default users exist:
  - `ben@example.com`
  - `genesis@example.com`
- Login uses one-time codes stored in Prisma
- Session tokens are hashed before storage

Right now the app effectively operates against the first household in the database. It is a single-household app with seeded defaults, not a general multi-tenant product yet.

## Architecture

### App Structure

- [`src/app`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/src/app) contains the App Router pages and API routes
- [`src/components`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/src/components) contains the UI building blocks
- [`src/lib/db`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/src/lib/db) handles Prisma and household bootstrap
- [`src/lib/plaid`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/src/lib/plaid) handles Plaid sync and persistence
- [`src/lib/domain`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/src/lib/domain) contains the app-facing repository and typed view models
- [`src/lib/budget`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/src/lib/budget) contains budget auto-assignment logic
- [`prisma`](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/prisma) contains the schema and migrations

### Data Flow

1. Plaid Link creates a link token.
2. The public token is exchanged for an access token.
3. Institution connections and accounts are persisted.
4. Manual sync fetches transactions and holdings from Plaid.
5. Transactions are normalized and stored in Prisma.
6. Rules and budget matchers assign owner, category, and budget bucket metadata.
7. Repository functions shape raw Prisma data into dashboard and page-ready view models.

### Current UI Pages

- `/app/overview`
- `/app/transactions`
- `/app/budget`
- `/app/net-worth`
- `/app/investments`
- `/app/settings/accounts`
- `/login`

## Data Model

Core Prisma models:

- `Household`
- `User`
- `Session`
- `LoginCode`
- `InstitutionConnection`
- `Account`
- `Transaction`
- `TransactionAttribution`
- `Rule`
- `BudgetItem`
- `BudgetMatcher`
- `Holding`
- `NetWorthSnapshot`

Notable domain rules:

- Positive transaction amounts are treated as spending
- Negative transaction amounts are treated as income
- Budget items can be assigned manually or by rule-like matcher
- Manual budget assignment is not overwritten by matcher re-application
- The Sankey flow is modeled as `income -> spender -> category -> subcategory`

## Plaid Notes

- Plaid products default to `transactions,investments`
- Sync currently uses a 180-day trailing window
- Webhook support exists, but the app still relies on explicit sync calls for the main refresh path
- Accounts and transactions are persisted locally so the app renders from your database, not directly from Plaid responses

Main Plaid endpoints:

- `POST /api/plaid/link-token`
- `POST /api/plaid/exchange`
- `POST /api/plaid/sync`
- `POST /api/plaid/webhook`

## Budgeting Model

The budget system supports three planning modes:

- `fixed_expense`
  Exact monthly commitments like mortgage, subscriptions, or daycare
- `flexible`
  Adjustable monthly buckets like groceries or restaurants
- `savings_goal`
  Intentional savings or sinking-fund targets

Transactions can land in budget items in three ways:

- manually from the budget page
- manually from the transactions workbench
- automatically through matchers on merchant, account, or category

## Hosting

The repo includes Fly config in [fly.toml](/Users/ben/Repos/personal-assistant/clappie/projects/household-finance/fly.toml).

Current Fly settings:

- app name: `household-finance`
- primary region: `ord`
- internal port: `8080`
- VM size: shared CPU, 1 GB RAM

### Deploy Flow

Typical deployment flow:

```bash
fly launch
fly secrets set DATABASE_URL=... DIRECT_URL=... APP_URL=... SESSION_SECRET=... PLAID_CLIENT_ID=... PLAID_SECRET=...
fly secrets set PLAID_ENV=production PLAID_WEBHOOK_URL=https://<your-app>.fly.dev/api/plaid/webhook PLAID_PRODUCTS=transactions,investments
fly secrets set RESEND_API_KEY=... EMAIL_FROM=...
fly deploy
```

You also need:

- a reachable Postgres database
- the Fly app URL registered in Plaid webhook settings
- the correct Plaid environment selected for the credentials in use

## Operations

### Local Dev Cycle

1. Start Postgres
2. Run `bun run dev`
3. Log in with the seeded user email
4. Use Plaid Link or sandbox connect
5. Run sync
6. Review transactions, rules, and budgets in the UI

### Database Changes

When editing the Prisma schema:

```bash
bun run prisma:generate
bun run prisma:migrate
```

### Production Checks

Before deploy:

```bash
bun run typecheck
bun run build
```

## Known Limitations

- Household selection is still based on the first household in the database
- Plaid sync is still manually triggered instead of scheduled
- Webhook handling is limited and does not fully replace manual sync
- There is no full recurring transaction engine yet
- Budget items can be created and assigned, but management is still early
- The login flow is household-specific and intentionally simple
- There are no meaningful automated tests yet

## Roadmap

1. Add authenticated household scoping instead of relying on the first seeded household.
2. Add scheduled or background Plaid sync execution.
3. Expand webhook handling so Plaid events can drive refreshes reliably.
4. Improve recurring expense detection and merchant cleanup.
5. Add budget item editing, archive flows, and stronger matcher management.
6. Add pagination, filters, and persistence for larger ledgers.
7. Add repair/update-mode institution flows for broken Plaid connections.
8. Add tests around sync, repositories, and mutation routes.
