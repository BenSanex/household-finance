import {
  AccountKind,
  AttributionSource,
  BudgetItemType,
  HouseholdMember,
  type Transaction
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ensureHousehold, getPrimaryHousehold } from "@/lib/db/bootstrap";
import type {
  AccountCard,
  BudgetAssignmentRow,
  BudgetBucket,
  BudgetItemRow,
  BudgetPlannerData,
  ConnectionRow,
  DashboardData,
  FlowEdge,
  FlowNode,
  HoldingRow,
  OverviewMetric,
  RuleRow,
  TransactionRow,
  TrendPoint
} from "@/lib/domain/types";

type FlowSpender = "ben" | "genesis" | "mila" | "shared";

const monthlyBudgetTargets: Record<string, number> = {
  Housing: 3100,
  "Food + Dining": 1200,
  Travel: 1400,
  Shopping: 700,
  Groceries: 1200,
  Dining: 900,
  Transportation: 650,
  Entertainment: 400,
  Healthcare: 500
};

const TREND_MONTHS = 6;

function toNumber(value: { toNumber(): number } | number | null | undefined) {
  if (typeof value === "number") {
    return value;
  }
  if (!value) {
    return 0;
  }
  return value.toNumber();
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function monthLabel(date: Date) {
  return date.toLocaleDateString("en-US", { month: "short" });
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}`;
}

function getTrailingMonths(count: number) {
  const months: Date[] = [];
  const cursor = startOfMonth(new Date());

  for (let index = count - 1; index >= 0; index -= 1) {
    months.push(new Date(cursor.getFullYear(), cursor.getMonth() - index, 1));
  }

  return months;
}

function titleCaseMember(member: HouseholdMember) {
  return member.toLowerCase() as "ben" | "genesis" | "shared";
}

function titleCaseSource(source: AttributionSource) {
  return source.toLowerCase() as "rule" | "manual";
}

function formatMoney(value: number, compact = false) {
  return Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    notation: compact ? "compact" : "standard"
  }).format(value);
}

function prettifyLabel(value: string | null | undefined) {
  if (!value) {
    return "Uncategorized";
  }

  return value
    .replaceAll("/", " ")
    .replaceAll("_", " ")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatTimestamp(value: Date | null | undefined) {
  if (!value) {
    return null;
  }

  return value.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function isExpenseTransaction(transaction: Pick<Transaction, "amount" | "primaryCategory" | "detailedCategory">) {
  const amount = toNumber(transaction.amount);
  const category = `${transaction.primaryCategory ?? ""} ${transaction.detailedCategory ?? ""}`.toUpperCase();

  return amount > 0 && !category.includes("TRANSFER");
}

function isIncomeTransaction(transaction: Pick<Transaction, "amount" | "primaryCategory" | "detailedCategory">) {
  const amount = toNumber(transaction.amount);
  const category = `${transaction.primaryCategory ?? ""} ${transaction.detailedCategory ?? ""}`.toUpperCase();

  return amount < 0 && !category.includes("TRANSFER");
}

function isBudgetRelevantTransaction(transaction: Pick<Transaction, "amount">) {
  return toNumber(transaction.amount) > 0;
}

function shouldCountForBudgetItem(
  itemType: BudgetItemType,
  transaction: Pick<Transaction, "amount" | "primaryCategory" | "detailedCategory">
) {
  if (itemType === BudgetItemType.savings_goal) {
    return isBudgetRelevantTransaction(transaction);
  }

  return isExpenseTransaction(transaction);
}

function getDisplayCategory(transaction: Pick<Transaction, "normalizedCategory" | "primaryCategory">) {
  return transaction.normalizedCategory ?? transaction.primaryCategory ?? "Uncategorized";
}

function getPrimaryCategoryLabel(
  transaction: Pick<Transaction, "normalizedCategory" | "primaryCategory">
) {
  return prettifyLabel(transaction.primaryCategory ?? transaction.normalizedCategory ?? "Uncategorized");
}

function getSubcategoryLabel(
  transaction: Pick<Transaction, "detailedCategory" | "merchantName" | "name">
) {
  return prettifyLabel(transaction.detailedCategory ?? transaction.merchantName ?? transaction.name);
}

function getSpenderLabel(spender: FlowSpender) {
  switch (spender) {
    case "ben":
      return "Ben";
    case "genesis":
      return "Genesis";
    case "mila":
      return "Mila";
    case "shared":
      return "Shared";
  }
}

function getSpenderColor(spender: FlowSpender) {
  switch (spender) {
    case "ben":
      return "#6bb7ff";
    case "genesis":
      return "#f46d75";
    case "mila":
      return "#b895ff";
    case "shared":
      return "#f8a44c";
  }
}

function deriveFlowSpender(
  transaction: Pick<
    Transaction,
    "name" | "merchantName" | "primaryCategory" | "detailedCategory" | "normalizedCategory"
  > & {
    attribution: { member: HouseholdMember } | null;
  }
): FlowSpender {
  const text = [
    transaction.name,
    transaction.merchantName,
    transaction.primaryCategory,
    transaction.detailedCategory,
    transaction.normalizedCategory
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  // Mila is not a persisted owner yet, so the Sankey infers child spending from transaction text.
  if (/(mila|daycare|school|child|kid|kids|baby|toys|toy|pediatric|children)/.test(text)) {
    return "mila";
  }

  const member = transaction.attribution?.member ?? HouseholdMember.shared;
  return member.toLowerCase() as Exclude<FlowSpender, "mila">;
}

function getAccountSummaries(accounts: AccountCard[]) {
  return accounts.reduce(
    (totals, account) => {
      const balance = Math.abs(account.balance);
      if (account.kind === "credit" || account.kind === "loan") {
        totals.liabilities += balance;
      } else {
        totals.assets += Math.max(account.balance, 0);
      }

      if (account.kind === "investment") {
        totals.investments += Math.max(account.balance, 0);
      }

      if (account.kind === "depository") {
        totals.cash += Math.max(account.balance, 0);
      }

      return totals;
    },
    { assets: 0, liabilities: 0, investments: 0, cash: 0 }
  );
}

async function loadAccounts(): Promise<AccountCard[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const accounts = await prisma.account.findMany({
    where: {
      isActive: true
    },
    include: {
      institutionConnection: true
    },
    orderBy: [{ kind: "asc" }, { name: "asc" }]
  });

  return accounts.map((account) => ({
    id: account.id,
    institution: account.institutionConnection?.institutionName ?? "Unlinked institution",
    name: account.name,
    mask: account.mask ?? "0000",
    kind: account.kind.toLowerCase() as AccountCard["kind"],
    balance: toNumber(account.currentBalance),
    status: (account.institutionConnection?.status.toLowerCase() ?? "healthy") as AccountCard["status"]
  }));
}

async function loadTransactions(limit?: number): Promise<TransactionRow[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const transactions = await prisma.transaction.findMany({
    include: {
      account: true,
      attribution: true,
      budgetItem: true
    },
    where: {
      pending: false
    },
    orderBy: [{ postedAt: "desc" }, { createdAt: "desc" }],
    ...(limit ? { take: limit } : {})
  });

  return transactions.map((transaction) => ({
    id: transaction.id,
    date: transaction.postedAt.toISOString().slice(0, 10),
    merchant: transaction.merchantName ?? transaction.name,
    account: transaction.account.name,
    amount: toNumber(transaction.amount),
    category: getDisplayCategory(transaction),
    member: titleCaseMember(transaction.attribution?.member ?? HouseholdMember.shared),
    source: titleCaseSource(transaction.attribution?.source ?? AttributionSource.rule),
    budgetItemId: transaction.budgetItemId,
    budgetItem: transaction.budgetItem?.name ?? null
  }));
}

async function loadConnections(): Promise<ConnectionRow[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const connections = await prisma.institutionConnection.findMany({
    include: {
      accounts: {
        where: {
          isActive: true
        }
      }
    },
    orderBy: [{ createdAt: "asc" }]
  });

  return connections.map((connection) => {
    const kindCounts = connection.accounts.reduce<Record<string, number>>((counts, account) => {
      counts[account.kind] = (counts[account.kind] ?? 0) + 1;
      return counts;
    }, {});

    const accountsLabel = Object.entries(kindCounts)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([kind, count]) => `${count} ${kind}`)
      .join(", ");

    return {
      id: connection.id,
      institution: connection.institutionName,
      status: connection.status.toLowerCase() as ConnectionRow["status"],
      accountCount: connection.accounts.length,
      accountsLabel: accountsLabel || "No active accounts",
      lastSyncAt: formatTimestamp(connection.lastSyncAt),
      lastWebhookAt: formatTimestamp(connection.lastWebhookAt)
    };
  });
}

async function loadRules(): Promise<RuleRow[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const rules = await prisma.rule.findMany({
    orderBy: [{ active: "desc" }, { priority: "asc" }, { updatedAt: "desc" }]
  });

  return rules.map((rule) => ({
    id: rule.id,
    name: rule.name,
    field: rule.field.toLowerCase() as RuleRow["field"],
    operator: rule.operator,
    pattern: rule.pattern,
    normalizedCategory: rule.normalizedCategory,
    assignMember: rule.assignMember ? (rule.assignMember.toLowerCase() as RuleRow["assignMember"]) : null,
    priority: rule.priority,
    active: rule.active,
    updatedAt: formatTimestamp(rule.updatedAt) ?? "Unknown"
  }));
}

async function loadHoldings(): Promise<HoldingRow[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const holdings = await prisma.holding.findMany({
    orderBy: { marketValue: "desc" }
  });

  const total = holdings.reduce((sum, holding) => sum + toNumber(holding.marketValue), 0) || 1;

  return holdings.map((holding) => ({
    symbol: holding.symbol,
    name: holding.name,
    quantity: toNumber(holding.quantity),
    marketValue: toNumber(holding.marketValue),
    allocation: (toNumber(holding.marketValue) / total) * 100
  }));
}

async function loadNetWorthTrend(accounts: AccountCard[]): Promise<TrendPoint[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const snapshots = await prisma.netWorthSnapshot.findMany({
    orderBy: { snapshotDate: "asc" }
  });

  if (!snapshots.length) {
    const totals = getAccountSummaries(accounts);
    return totals.assets || totals.liabilities
      ? [{ label: monthLabel(new Date()), value: totals.assets - totals.liabilities }]
      : [];
  }

  return snapshots.slice(-TREND_MONTHS).map((snapshot) => ({
    label: monthLabel(snapshot.snapshotDate),
    value: toNumber(snapshot.netWorth)
  }));
}

async function loadSpendingTrend(): Promise<TrendPoint[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const months = getTrailingMonths(TREND_MONTHS);
  const transactions = await prisma.transaction.findMany({
    where: {
      pending: false,
      postedAt: {
        gte: months[0]
      }
    },
    orderBy: { postedAt: "asc" }
  });

  const spendByMonth = new Map(months.map((month) => [monthKey(month), 0]));
  for (const transaction of transactions) {
    if (!isExpenseTransaction(transaction)) {
      continue;
    }
    const key = monthKey(transaction.postedAt);
    spendByMonth.set(key, (spendByMonth.get(key) ?? 0) + toNumber(transaction.amount));
  }

  return months.map((month) => ({
    label: monthLabel(month),
    value: spendByMonth.get(monthKey(month)) ?? 0
  }));
}

function summarizeMatcher(field: string, pattern: string) {
  return `${field} contains "${pattern}"`;
}

async function loadBudgetItemsCurrentMonth(): Promise<BudgetItemRow[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const currentMonth = startOfMonth(new Date());
  const items = await prisma.budgetItem.findMany({
    where: {
      active: true
    },
    include: {
      matchers: {
        where: {
          active: true
        },
        orderBy: [{ priority: "asc" }, { createdAt: "asc" }]
      },
      transactions: {
        where: {
          pending: false,
          postedAt: {
            gte: currentMonth
          }
        }
      }
    },
    orderBy: [{ type: "asc" }, { name: "asc" }]
  });

  return items.map((item) => {
    const spentAmount = item.transactions
      .filter((transaction) => shouldCountForBudgetItem(item.type, transaction))
      .reduce((sum, transaction) => sum + toNumber(transaction.amount), 0);
    const targetAmount = toNumber(item.targetAmount);

    return {
      id: item.id,
      name: item.name,
      type: item.type.toLowerCase() as BudgetItemRow["type"],
      targetAmount,
      spentAmount,
      remainingAmount: targetAmount - spentAmount,
      progress: targetAmount ? spentAmount / targetAmount : 0,
      transactionCount: item.transactions.filter((transaction) => shouldCountForBudgetItem(item.type, transaction)).length,
      matcherSummary: item.matchers.map((matcher) =>
        summarizeMatcher(matcher.field.toLowerCase(), matcher.pattern)
      ),
      notes: item.notes
    };
  });
}

async function loadUnassignedBudgetTransactions(): Promise<BudgetAssignmentRow[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const currentMonth = startOfMonth(new Date());
  const transactions = await prisma.transaction.findMany({
    include: {
      account: true,
      budgetItem: true
    },
    where: {
      pending: false,
      postedAt: {
        gte: currentMonth
      },
      budgetItemId: null
    },
    orderBy: [{ postedAt: "desc" }, { createdAt: "desc" }],
    take: 24
  });

  return transactions.filter(isBudgetRelevantTransaction).map((transaction) => ({
    id: transaction.id,
    date: transaction.postedAt.toISOString().slice(0, 10),
    merchant: transaction.merchantName ?? transaction.name,
    account: transaction.account.name,
    amount: toNumber(transaction.amount),
    category: getDisplayCategory(transaction),
    budgetItemId: transaction.budgetItemId,
    budgetItemName: transaction.budgetItem?.name ?? null
  }));
}

export async function getBudgetPlannerRows(): Promise<BudgetPlannerData> {
  const items = await loadBudgetItemsCurrentMonth();
  const unassignedTransactions = await loadUnassignedBudgetTransactions();

  return {
    fixedExpenses: items.filter((item) => item.type === "fixed_expense"),
    flexibleBuckets: items.filter((item) => item.type === "flexible"),
    savingsGoals: items.filter((item) => item.type === "savings_goal"),
    unassignedTransactions
  };
}

async function loadBudgetBuckets(): Promise<BudgetBucket[]> {
  if (!(await ensureHousehold())) {
    return [];
  }

  const budgetItems = await prisma.budgetItem.findMany({
    where: {
      active: true
    },
    include: {
      transactions: {
        include: {
          attribution: true
        },
        where: {
          pending: false,
          postedAt: {
            gte: startOfMonth(new Date())
          }
        }
      }
    },
    orderBy: [{ type: "asc" }, { name: "asc" }]
  });

  if (budgetItems.length) {
    return budgetItems.map((item) => {
      const totals = item.transactions.filter((transaction) => shouldCountForBudgetItem(item.type, transaction)).reduce(
        (ownerMix, transaction) => {
          const member = titleCaseMember(transaction.attribution?.member ?? HouseholdMember.shared);
          ownerMix[member] += toNumber(transaction.amount);
          return ownerMix;
        },
        { ben: 0, genesis: 0, shared: 0 }
      );
      const spent = item.transactions
        .filter((transaction) => shouldCountForBudgetItem(item.type, transaction))
        .reduce((sum, transaction) => sum + toNumber(transaction.amount), 0);
      const denominator = spent || 1;

      return {
        category: item.name,
        spent,
        budget: toNumber(item.targetAmount),
        ownerMix: {
          ben: totals.ben / denominator,
          genesis: totals.genesis / denominator,
          shared: totals.shared / denominator
        }
      };
    });
  }

  const currentMonth = startOfMonth(new Date());
  const transactions = await prisma.transaction.findMany({
    include: { attribution: true },
    where: {
      pending: false,
      postedAt: {
        gte: currentMonth
      }
    },
    orderBy: { postedAt: "desc" }
  });

  const byCategory = new Map<string, BudgetBucket>();

  for (const transaction of transactions) {
    if (!isExpenseTransaction(transaction)) {
      continue;
    }

    const category = getDisplayCategory(transaction);
    const amount = toNumber(transaction.amount);
    const existing =
      byCategory.get(category) ??
      {
        category,
        spent: 0,
        budget: monthlyBudgetTargets[category] ?? Math.max(100, Math.ceil(amount * 1.25 / 50) * 50),
        ownerMix: { ben: 0, genesis: 0, shared: 0 }
      };

    existing.spent += amount;
    const member = titleCaseMember(transaction.attribution?.member ?? HouseholdMember.shared);
    existing.ownerMix[member] += amount;
    byCategory.set(category, existing);
  }

  return [...byCategory.values()]
    .map((bucket) => {
      const total = bucket.spent || 1;
      return {
        ...bucket,
        ownerMix: {
          ben: bucket.ownerMix.ben / total,
          genesis: bucket.ownerMix.genesis / total,
          shared: bucket.ownerMix.shared / total
        }
      };
    })
    .sort((a, b) => b.spent - a.spent);
}

async function loadFlow(): Promise<{ nodes: FlowNode[]; edges: FlowEdge[] }> {
  if (!(await ensureHousehold())) {
    return { nodes: [], edges: [] };
  }

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 30);

  const transactions = await prisma.transaction.findMany({
    include: {
      attribution: true
    },
    where: {
      pending: false,
      postedAt: {
        gte: startDate
      }
    }
  });

  const incomeAmount = transactions
    .filter(isIncomeTransaction)
    .reduce((sum, transaction) => sum + Math.abs(toNumber(transaction.amount)), 0);
  const expenseTransactions = transactions.filter(isExpenseTransaction);
  const totalSpend = expenseTransactions.reduce((sum, transaction) => sum + toNumber(transaction.amount), 0);
  const sourceAmount = Math.max(incomeAmount, totalSpend);

  if (!sourceAmount || !expenseTransactions.length) {
    return { nodes: [], edges: [] };
  }

  const categoryTotals = new Map<string, number>();
  for (const transaction of expenseTransactions) {
    const category = getPrimaryCategoryLabel(transaction);
    categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + toNumber(transaction.amount));
  }

  const topCategoryNames = new Set(
    [...categoryTotals.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 6)
      .map(([category]) => category)
  );

  const subcategoryTotals = new Map<string, number>();
  const categorizedTransactions = expenseTransactions.map((transaction) => {
    const rawCategory = getPrimaryCategoryLabel(transaction);
    const category = topCategoryNames.has(rawCategory) ? rawCategory : "Other categories";
    const rawSubcategory = getSubcategoryLabel(transaction);
    const subcategoryKey = `${category}:::${rawSubcategory}`;
    subcategoryTotals.set(subcategoryKey, (subcategoryTotals.get(subcategoryKey) ?? 0) + toNumber(transaction.amount));

    return {
      amount: toNumber(transaction.amount),
      spender: deriveFlowSpender(transaction),
      category,
      subcategory: rawSubcategory
    };
  });

  const topSubcategoryNames = new Set(
    [...subcategoryTotals.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 12)
      .map(([key]) => key)
  );

  const nodes = new Map<string, FlowNode>();
  const edgeAmounts = new Map<string, number>();

  function upsertNode(node: FlowNode) {
    const existing = nodes.get(node.id);
    if (existing) {
      existing.amount += node.amount;
      return;
    }
    nodes.set(node.id, { ...node });
  }

  function addEdge(from: string, to: string, amount: number) {
    const key = `${from}:::${to}`;
    edgeAmounts.set(key, (edgeAmounts.get(key) ?? 0) + amount);
  }

  upsertNode({
    id: "income",
    label: incomeAmount > 0 ? "Income" : "Tracked spend",
    amount: sourceAmount,
    color: "#6ed8a7",
    layer: 0
  });

  for (const transaction of categorizedTransactions) {
    const resolvedSubcategory = topSubcategoryNames.has(`${transaction.category}:::${transaction.subcategory}`)
      ? transaction.subcategory
      : `Other ${transaction.category}`;
    const spenderId = `spender-${transaction.spender}`;
    const categoryId = `category-${transaction.category}`;
    const subcategoryId = `subcategory-${transaction.category}-${resolvedSubcategory}`;

    upsertNode({
      id: spenderId,
      label: getSpenderLabel(transaction.spender),
      amount: transaction.amount,
      color: getSpenderColor(transaction.spender),
      layer: 1
    });
    upsertNode({
      id: categoryId,
      label: transaction.category,
      amount: transaction.amount,
      color: "#d1b48f",
      layer: 2
    });
    upsertNode({
      id: subcategoryId,
      label: resolvedSubcategory,
      amount: transaction.amount,
      color: "#a89fef",
      layer: 3
    });

    addEdge("income", spenderId, transaction.amount);
    addEdge(spenderId, categoryId, transaction.amount);
    addEdge(categoryId, subcategoryId, transaction.amount);
  }

  const remainingCash = Math.max(incomeAmount - totalSpend, 0);
  if (remainingCash > 0) {
    upsertNode({
      id: "spender-shared",
      label: "Shared",
      amount: remainingCash,
      color: getSpenderColor("shared"),
      layer: 1
    });
    upsertNode({
      id: "category-retained-cash",
      label: "Retained cash",
      amount: remainingCash,
      color: "#d1b48f",
      layer: 2
    });
    upsertNode({
      id: "subcategory-retained-cash-unspent",
      label: "Unspent",
      amount: remainingCash,
      color: "#a89fef",
      layer: 3
    });

    addEdge("income", "spender-shared", remainingCash);
    addEdge("spender-shared", "category-retained-cash", remainingCash);
    addEdge("category-retained-cash", "subcategory-retained-cash-unspent", remainingCash);
  }

  return {
    nodes: [...nodes.values()],
    edges: [...edgeAmounts.entries()].map(([key, amount]) => {
      const [from, to] = key.split(":::");
      return { from, to, amount };
    })
  };
}

async function loadMetrics(
  accounts: AccountCard[],
  budgetBuckets: BudgetBucket[],
  holdings: HoldingRow[],
  netWorthTrend: TrendPoint[],
  spendingTrend: TrendPoint[]
): Promise<OverviewMetric[]> {
  const totals = getAccountSummaries(accounts);
  const netWorth = totals.assets - totals.liabilities;
  const previousNetWorth = netWorthTrend.at(-2)?.value ?? netWorth;
  const spend = spendingTrend.at(-1)?.value ?? budgetBuckets.reduce((sum, bucket) => sum + bucket.spent, 0);
  const previousSpend = spendingTrend.at(-2)?.value ?? spend;
  const holdingsValue = holdings.reduce((sum, holding) => sum + holding.marketValue, 0);
  const investments = holdingsValue || totals.investments;
  const cashRunway = spend > 0 ? totals.cash / spend : 0;

  const netWorthChange = previousNetWorth ? ((netWorth - previousNetWorth) / Math.abs(previousNetWorth)) * 100 : 0;
  const spendChange = previousSpend ? ((spend - previousSpend) / Math.abs(previousSpend)) * 100 : 0;

  return [
    {
      label: "Net worth",
      value: formatMoney(netWorth),
      change: previousNetWorth
        ? `${netWorthChange >= 0 ? "+" : ""}${netWorthChange.toFixed(1)}% vs prior snapshot`
        : "First synced snapshot",
      tone: netWorthChange >= 0 ? "positive" : "negative"
    },
    {
      label: "Monthly spend",
      value: formatMoney(spend),
      change: previousSpend
        ? `${spendChange >= 0 ? "+" : ""}${spendChange.toFixed(1)}% vs prior month`
        : `${budgetBuckets.length} active categories`,
      tone: spendChange <= 0 ? "positive" : "negative"
    },
    {
      label: "Investments",
      value: formatMoney(investments),
      change: holdings.length ? `${holdings.length} synced holdings` : "Investment account balances only",
      tone: "positive"
    },
    {
      label: "Cash buffer",
      value: formatMoney(totals.cash),
      change: spend > 0 ? `${cashRunway.toFixed(1)} months runway` : "Waiting for spending history",
      tone: "neutral"
    }
  ];
}

export async function loadLiveDashboardData(): Promise<DashboardData> {
  await getPrimaryHousehold();

  const [accounts, recentTransactions, holdings, spendingTrend, budgetBuckets, flow] = await Promise.all([
    loadAccounts(),
    loadTransactions(12),
    loadHoldings(),
    loadSpendingTrend(),
    loadBudgetBuckets(),
    loadFlow()
  ]);

  const netWorthTrend = await loadNetWorthTrend(accounts);
  const metrics = await loadMetrics(accounts, budgetBuckets, holdings, netWorthTrend, spendingTrend);

  return {
    metrics,
    netWorthTrend,
    spendingTrend,
    flow,
    budgetBuckets,
    recentTransactions,
    accounts,
    holdings
  };
}

export async function getConnectionRows(): Promise<ConnectionRow[]> {
  return loadConnections();
}

export async function getRuleRows(): Promise<RuleRow[]> {
  return loadRules();
}

export async function getTransactionRows(): Promise<TransactionRow[]> {
  return loadTransactions();
}
