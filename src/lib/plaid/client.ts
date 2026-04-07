import {
  AccountBase,
  AccountType,
  Configuration,
  CountryCode,
  CreditAccountSubtype,
  DepositoryAccountSubtype,
  Holding as PlaidHolding,
  InstitutionsGetByIdRequest,
  InvestmentAccountSubtype,
  InvestmentsHoldingsGetResponse,
  ItemPublicTokenExchangeResponse,
  LinkTokenCreateRequest,
  LoanAccountSubtype,
  PlaidApi,
  PlaidEnvironments,
  Products,
  SandboxPublicTokenCreateRequest,
  Security,
  Transaction as PlaidTransaction
} from "plaid";
import { AccountKind, AttributionSource, ConnectionState, HouseholdMember } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ensureHousehold, getPrimaryHousehold } from "@/lib/db/bootstrap";
import { getCurrentUser } from "@/lib/auth/session";
import { applyBudgetMatchersForTransactions } from "@/lib/budget/service";

const environment = (process.env.PLAID_ENV ?? "sandbox") as keyof typeof PlaidEnvironments;
const products = (process.env.PLAID_PRODUCTS ?? "transactions,investments")
  .split(",")
  .map((product) => product.trim())
  .filter(Boolean) as Products[];

const SYNC_WINDOW_DAYS = 180;

function mapAccountKind(account: AccountBase): AccountKind {
  switch (account.type) {
    case AccountType.Credit:
      return AccountKind.credit;
    case AccountType.Investment:
      return AccountKind.investment;
    case AccountType.Loan:
      return AccountKind.loan;
    default:
      return AccountKind.depository;
  }
}

function getSubtype(account: AccountBase) {
  const subtype =
    (account.subtype as
      | DepositoryAccountSubtype
      | CreditAccountSubtype
      | InvestmentAccountSubtype
      | LoanAccountSubtype
      | null
      | undefined) ?? null;

  return subtype ? String(subtype) : null;
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function getSyncStartDate() {
  const date = new Date();
  date.setDate(date.getDate() - SYNC_WINDOW_DAYS);
  return date;
}

function toTitleCase(value: string) {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function deriveCategory(transaction: PlaidTransaction) {
  const primary = transaction.personal_finance_category?.primary ?? transaction.category?.[0] ?? null;
  const detailed =
    transaction.personal_finance_category?.detailed ??
    transaction.category?.join(" / ") ??
    primary;

  const normalized =
    transaction.personal_finance_category?.detailed
      ? toTitleCase(transaction.personal_finance_category.detailed)
      : primary
        ? toTitleCase(primary)
        : null;

  return {
    primary,
    detailed,
    normalized
  };
}

function isInvestmentAccount(account: AccountBase) {
  return mapAccountKind(account) === AccountKind.investment;
}

async function upsertAccountsForConnection(
  householdId: string,
  connectionId: string,
  accounts: AccountBase[]
) {
  const seenAccountIds = new Set(accounts.map((account) => account.account_id));

  await prisma.account.updateMany({
    where: {
      householdId,
      institutionConnectionId: connectionId,
      plaidAccountId: {
        notIn: [...seenAccountIds]
      }
    },
    data: {
      isActive: false
    }
  });

  for (const account of accounts) {
    await prisma.account.upsert({
      where: {
        plaidAccountId: account.account_id
      },
      update: {
        institutionConnectionId: connectionId,
        householdId,
        name: account.name,
        mask: account.mask ?? undefined,
        kind: mapAccountKind(account),
        subtype: getSubtype(account) ?? undefined,
        currentBalance: account.balances.current ?? 0,
        availableBalance: account.balances.available ?? null,
        currency: account.balances.iso_currency_code ?? "USD",
        isActive: true
      },
      create: {
        householdId,
        institutionConnectionId: connectionId,
        plaidAccountId: account.account_id,
        name: account.name,
        mask: account.mask ?? undefined,
        kind: mapAccountKind(account),
        subtype: getSubtype(account) ?? undefined,
        currentBalance: account.balances.current ?? 0,
        availableBalance: account.balances.available ?? null,
        currency: account.balances.iso_currency_code ?? "USD",
        isActive: true
      }
    });
  }
}

async function fetchAllTransactions(client: PlaidApi, accessToken: string) {
  const transactions: PlaidTransaction[] = [];
  let offset = 0;
  let total = 0;

  do {
    const response = await client.transactionsGet({
      access_token: accessToken,
      start_date: isoDate(getSyncStartDate()),
      end_date: isoDate(new Date()),
      options: {
        count: 500,
        offset
      }
    });

    transactions.push(...response.data.transactions);
    total = response.data.total_transactions;
    offset += response.data.transactions.length;
  } while (transactions.length < total);

  return transactions;
}

async function syncTransactionsForConnection(
  client: PlaidApi,
  householdId: string,
  connectionId: string,
  accessToken: string
) {
  const transactions = await fetchAllTransactions(client, accessToken);
  const persistedTransactionIds: string[] = [];
  const accounts = await prisma.account.findMany({
    where: {
      householdId,
      institutionConnectionId: connectionId,
      plaidAccountId: {
        not: null
      }
    }
  });
  const accountMap = new Map(
    accounts
      .filter((account) => account.plaidAccountId)
      .map((account) => [account.plaidAccountId as string, account])
  );

  for (const transaction of transactions) {
    const account = accountMap.get(transaction.account_id);
    if (!account) {
      continue;
    }

    const category = deriveCategory(transaction);
    const record = await prisma.transaction.upsert({
      where: {
        plaidTransactionId: transaction.transaction_id
      },
      update: {
        accountId: account.id,
        householdId,
        pendingTransactionId: transaction.pending_transaction_id ?? undefined,
        name: transaction.name,
        merchantName: transaction.merchant_name ?? undefined,
        amount: transaction.amount,
        currency: transaction.iso_currency_code ?? "USD",
        postedAt: new Date(transaction.date),
        authorizedAt: transaction.authorized_datetime
          ? new Date(transaction.authorized_datetime)
          : transaction.authorized_date
            ? new Date(transaction.authorized_date)
            : null,
        pending: transaction.pending,
        primaryCategory: category.primary ?? undefined,
        detailedCategory: category.detailed ?? undefined,
        normalizedCategory: category.normalized ?? undefined
      },
      create: {
        householdId,
        accountId: account.id,
        plaidTransactionId: transaction.transaction_id,
        pendingTransactionId: transaction.pending_transaction_id ?? undefined,
        name: transaction.name,
        merchantName: transaction.merchant_name ?? undefined,
        amount: transaction.amount,
        currency: transaction.iso_currency_code ?? "USD",
        postedAt: new Date(transaction.date),
        authorizedAt: transaction.authorized_datetime
          ? new Date(transaction.authorized_datetime)
          : transaction.authorized_date
            ? new Date(transaction.authorized_date)
            : null,
        pending: transaction.pending,
        primaryCategory: category.primary ?? undefined,
        detailedCategory: category.detailed ?? undefined,
        normalizedCategory: category.normalized ?? undefined
      }
    });

    await prisma.transactionAttribution.upsert({
      where: {
        transactionId: record.id
      },
      update: {},
      create: {
        transactionId: record.id,
        member: HouseholdMember.shared,
        source: AttributionSource.rule
      }
    });

    persistedTransactionIds.push(record.id);
  }

  await applyBudgetMatchersForTransactions(persistedTransactionIds);

  return transactions.length;
}

async function syncHoldingsForConnection(
  client: PlaidApi,
  householdId: string,
  connectionId: string,
  accessToken: string
) {
  let response: InvestmentsHoldingsGetResponse;

  try {
    response = (await client.investmentsHoldingsGet({
      access_token: accessToken
    })).data;
  } catch {
    return 0;
  }

  const investmentAccounts = response.accounts.filter(isInvestmentAccount);
  await upsertAccountsForConnection(householdId, connectionId, response.accounts);

  const accountMap = new Map(
    (
      await prisma.account.findMany({
        where: {
          householdId,
          institutionConnectionId: connectionId,
          plaidAccountId: {
            in: investmentAccounts.map((account) => account.account_id)
          }
        }
      })
    ).map((account) => [account.plaidAccountId as string, account])
  );
  const securityMap = new Map<string, Security>(response.securities.map((security) => [security.security_id, security]));

  await prisma.holding.deleteMany({
    where: {
      accountId: {
        in: [...accountMap.values()].map((account) => account.id)
      }
    }
  });

  for (const holding of response.holdings) {
    const account = accountMap.get(holding.account_id);
    if (!account) {
      continue;
    }

    const security = securityMap.get(holding.security_id);
    await createHolding(account.id, holding, security);
  }

  return response.holdings.length;
}

async function createHolding(accountId: string, holding: PlaidHolding, security?: Security) {
  await prisma.holding.create({
    data: {
      accountId,
      symbol: security?.ticker_symbol ?? holding.security_id,
      name: security?.name ?? security?.ticker_symbol ?? holding.security_id,
      quantity: holding.quantity,
      price: holding.institution_price,
      marketValue: holding.institution_value ?? holding.institution_price * holding.quantity,
      asOfDate: holding.institution_price_as_of ? new Date(holding.institution_price_as_of) : new Date()
    }
  });
}

async function persistNetWorthSnapshot(householdId: string) {
  const accounts = await prisma.account.findMany({
    where: {
      householdId,
      isActive: true
    }
  });

  const assets = accounts.reduce((sum, account) => {
    if (account.kind === AccountKind.credit || account.kind === AccountKind.loan) {
      return sum;
    }
    return sum + Number(account.currentBalance);
  }, 0);

  const liabilities = accounts.reduce((sum, account) => {
    if (account.kind === AccountKind.credit || account.kind === AccountKind.loan) {
      return sum + Math.abs(Number(account.currentBalance));
    }
    return sum;
  }, 0);

  const snapshotDate = startOfToday();
  await prisma.netWorthSnapshot.upsert({
    where: {
      householdId_snapshotDate: {
        householdId,
        snapshotDate
      }
    },
    update: {
      assets,
      liabilities,
      netWorth: assets - liabilities
    },
    create: {
      householdId,
      snapshotDate,
      assets,
      liabilities,
      netWorth: assets - liabilities
    }
  });
}

async function syncConnectionById(connectionId: string) {
  const client = getPlaidClient();
  if (!client) {
    return {
      configured: false,
      transactionsSynced: 0,
      holdingsSynced: 0
    };
  }

  const connection = await prisma.institutionConnection.findUnique({
    where: {
      id: connectionId
    }
  });

  if (!connection) {
    return {
      configured: true,
      transactionsSynced: 0,
      holdingsSynced: 0
    };
  }

  await prisma.institutionConnection.update({
    where: {
      id: connection.id
    },
    data: {
      status: ConnectionState.syncing
    }
  });

  try {
    const accountsResponse = await client.accountsGet({
      access_token: connection.plaidAccessToken
    });

    await upsertAccountsForConnection(connection.householdId, connection.id, accountsResponse.data.accounts);
    const transactionsSynced = await syncTransactionsForConnection(
      client,
      connection.householdId,
      connection.id,
      connection.plaidAccessToken
    );
    const holdingsSynced = await syncHoldingsForConnection(
      client,
      connection.householdId,
      connection.id,
      connection.plaidAccessToken
    );

    await persistNetWorthSnapshot(connection.householdId);

    await prisma.institutionConnection.update({
      where: {
        id: connection.id
      },
      data: {
        status: ConnectionState.healthy,
        lastSyncAt: new Date()
      }
    });

    return {
      configured: true,
      transactionsSynced,
      holdingsSynced
    };
  } catch (error) {
    await prisma.institutionConnection.update({
      where: {
        id: connection.id
      },
      data: {
        status: ConnectionState.error,
        lastWebhookAt: new Date()
      }
    });

    throw error;
  }
}

async function getInstitutionName(client: PlaidApi, institutionId: string | null | undefined) {
  if (!institutionId) {
    return "Unknown institution";
  }

  try {
    const request: InstitutionsGetByIdRequest = {
      institution_id: institutionId,
      country_codes: [CountryCode.Us]
    };
    const response = await client.institutionsGetById(request);
    return response.data.institution.name;
  } catch {
    return institutionId;
  }
}

export function isPlaidConfigured() {
  return Boolean(process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET);
}

export function getPlaidClient() {
  if (!isPlaidConfigured()) {
    return null;
  }

  const configuration = new Configuration({
    basePath: PlaidEnvironments[environment],
    baseOptions: {
      headers: {
        "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID,
        "PLAID-SECRET": process.env.PLAID_SECRET
      }
    }
  });

  return new PlaidApi(configuration);
}

export async function createLinkToken(accessToken?: string) {
  const client = getPlaidClient();
  const currentUser = await getCurrentUser();

  if (!client) {
    return {
      link_token: "development-link-token",
      expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      configured: false
    };
  }

  const request: LinkTokenCreateRequest = {
    user: {
      client_user_id: currentUser?.id ?? "household-ben-genesis"
    },
    client_name: "Household Finance",
    products,
    country_codes: [CountryCode.Us],
    language: "en",
    webhook: process.env.PLAID_WEBHOOK_URL
  };

  if (accessToken) {
    request.access_token = accessToken;
    request.update = {
      account_selection_enabled: true
    };
  }

  const response = await client.linkTokenCreate(request);

  return {
    ...response.data,
    configured: true
  };
}

export async function exchangePublicToken(publicToken: string) {
  const client = getPlaidClient();

  if (!client) {
    return {
      access_token: "development-access-token",
      item_id: `item_${publicToken}`
    };
  }

  const response = await client.itemPublicTokenExchange({
    public_token: publicToken
  });

  return response.data;
}

export async function exchangeAndPersistPublicToken(publicToken: string) {
  const client = getPlaidClient();
  const household = await getPrimaryHousehold();

  if (!client || !household) {
    return {
      configured: false,
      itemId: `item_${publicToken}`,
      institutionName: "Development institution",
      accountsConnected: 0,
      transactionsSynced: 0,
      holdingsSynced: 0
    };
  }

  await ensureHousehold();

  const exchanged = (await exchangePublicToken(publicToken)) as ItemPublicTokenExchangeResponse;
  const item = await client.itemGet({
    access_token: exchanged.access_token
  });
  const accounts = await client.accountsGet({
    access_token: exchanged.access_token
  });

  const institutionName = await getInstitutionName(client, item.data.item.institution_id);

  const connection = await prisma.institutionConnection.upsert({
    where: { itemId: exchanged.item_id },
    update: {
      institutionId: item.data.item.institution_id ?? undefined,
      institutionName,
      status: ConnectionState.healthy,
      plaidAccessToken: exchanged.access_token,
      lastSyncAt: new Date()
    },
    create: {
      householdId: household.id,
      itemId: exchanged.item_id,
      institutionId: item.data.item.institution_id ?? undefined,
      institutionName,
      status: ConnectionState.healthy,
      plaidAccessToken: exchanged.access_token,
      lastSyncAt: new Date()
    }
  });

  await upsertAccountsForConnection(household.id, connection.id, accounts.data.accounts);
  const synced = await syncConnectionById(connection.id);

  return {
    configured: true,
    itemId: exchanged.item_id,
    institutionName,
    accountsConnected: accounts.data.accounts.length,
    transactionsSynced: synced.transactionsSynced,
    holdingsSynced: synced.holdingsSynced
  };
}

export async function sandboxCreateAndPersistItem({
  institutionId,
  username,
  password
}: {
  institutionId?: string;
  username?: string;
  password?: string;
}) {
  const client = getPlaidClient();

  if (!client || environment !== "sandbox") {
    return {
      configured: false,
      message: "Sandbox helper requires a configured Plaid sandbox environment."
    };
  }

  const request: SandboxPublicTokenCreateRequest = {
    institution_id: institutionId ?? "ins_109508",
    initial_products: products,
    options: {
      override_username: username ?? "user_good",
      override_password: password ?? "pass_good"
    }
  };

  const response = await client.sandboxPublicTokenCreate(request);
  const persisted = await exchangeAndPersistPublicToken(response.data.public_token);

  return {
    ...persisted,
    configured: true,
    institutionId: request.institution_id
  };
}

export async function syncPlaidConnections() {
  if (!(await ensureHousehold())) {
    return {
      configured: false,
      connectionsSynced: 0,
      transactionsSynced: 0,
      holdingsSynced: 0
    };
  }

  const client = getPlaidClient();
  if (!client) {
    return {
      configured: false,
      connectionsSynced: 0,
      transactionsSynced: 0,
      holdingsSynced: 0
    };
  }

  const connections = await prisma.institutionConnection.findMany({
    orderBy: {
      createdAt: "asc"
    }
  });

  let transactionsSynced = 0;
  let holdingsSynced = 0;

  for (const connection of connections) {
    const result = await syncConnectionById(connection.id);
    transactionsSynced += result.transactionsSynced;
    holdingsSynced += result.holdingsSynced;
  }

  return {
    configured: true,
    connectionsSynced: connections.length,
    transactionsSynced,
    holdingsSynced
  };
}

export async function markConnectionStatus(itemId: string, status: ConnectionState) {
  if (!(await ensureHousehold())) {
    return;
  }

  await prisma.institutionConnection.updateMany({
    where: { itemId },
    data: {
      status,
      lastWebhookAt: new Date()
    }
  });
}
