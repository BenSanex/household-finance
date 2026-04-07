import { BudgetAssignmentSource, RuleField } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

function normalize(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

function getMatcherValue(
  field: RuleField,
  transaction: {
    name: string;
    merchantName: string | null;
    normalizedCategory: string | null;
    primaryCategory: string | null;
    account: { name: string };
  }
) {
  switch (field) {
    case RuleField.account:
      return transaction.account.name;
    case RuleField.category:
      return transaction.normalizedCategory ?? transaction.primaryCategory ?? transaction.name;
    case RuleField.merchant:
    default:
      return transaction.merchantName ?? transaction.name;
  }
}

function matchesPattern(operator: string, value: string, pattern: string) {
  const normalizedValue = normalize(value);
  const normalizedPattern = normalize(pattern);

  if (!normalizedPattern) {
    return false;
  }

  switch (operator) {
    case "equals":
      return normalizedValue === normalizedPattern;
    case "starts_with":
      return normalizedValue.startsWith(normalizedPattern);
    default:
      return normalizedValue.includes(normalizedPattern);
  }
}

type TransactionMatchRecord = {
  id: string;
  householdId: string;
  pending: boolean;
  budgetAssignmentSource: BudgetAssignmentSource | null;
  name: string;
  merchantName: string | null;
  normalizedCategory: string | null;
  primaryCategory: string | null;
  account: { name: string };
};

type MatcherRecord = {
  budgetItemId: string;
  field: RuleField;
  operator: string;
  pattern: string;
};

function findMatchedBudgetItemId(transaction: TransactionMatchRecord, matchers: MatcherRecord[]) {
  const matched = matchers.find((matcher) =>
    matchesPattern(matcher.operator, getMatcherValue(matcher.field, transaction), matcher.pattern)
  );

  return matched?.budgetItemId ?? null;
}

async function applyResolvedBudgetAssignment(transaction: TransactionMatchRecord, budgetItemId: string | null) {
  if (transaction.budgetAssignmentSource === BudgetAssignmentSource.manual) {
    return;
  }

  await prisma.transaction.update({
    where: { id: transaction.id },
    data: budgetItemId
      ? {
          budgetItemId,
          budgetAssignmentSource: BudgetAssignmentSource.rule
        }
      : {
          budgetItemId: null,
          budgetAssignmentSource: null
        }
  });
}

async function getHouseholdMatchers(householdId: string) {
  const matchers = await prisma.budgetMatcher.findMany({
    where: {
      active: true,
      budgetItem: {
        householdId,
        active: true
      }
    },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }]
  });

  return matchers.map((matcher) => ({
    budgetItemId: matcher.budgetItemId,
    field: matcher.field,
    operator: matcher.operator,
    pattern: matcher.pattern
  }));
}

export async function applyBudgetMatchersForTransaction(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      account: true
    }
  });

  if (!transaction || transaction.pending) {
    return;
  }

  const matchers = await getHouseholdMatchers(transaction.householdId);
  await applyResolvedBudgetAssignment(transaction, findMatchedBudgetItemId(transaction, matchers));
}

export async function applyBudgetMatchersForTransactions(transactionIds: string[]) {
  const transactions = await prisma.transaction.findMany({
    where: {
      id: {
        in: transactionIds
      }
    },
    include: {
      account: true
    }
  });

  const matchersByHousehold = new Map<string, MatcherRecord[]>();

  for (const transaction of transactions) {
    if (transaction.pending || transaction.budgetAssignmentSource === BudgetAssignmentSource.manual) {
      continue;
    }

    if (!matchersByHousehold.has(transaction.householdId)) {
      matchersByHousehold.set(transaction.householdId, await getHouseholdMatchers(transaction.householdId));
    }

    await applyResolvedBudgetAssignment(
      transaction,
      findMatchedBudgetItemId(transaction, matchersByHousehold.get(transaction.householdId) ?? [])
    );
  }
}

export async function reapplyBudgetMatchersForHousehold(householdId: string) {
  const transactions = await prisma.transaction.findMany({
    where: {
      householdId,
      pending: false
    },
    include: {
      account: true
    }
  });
  const matchers = await getHouseholdMatchers(householdId);

  for (const transaction of transactions) {
    if (transaction.budgetAssignmentSource === BudgetAssignmentSource.manual) {
      continue;
    }

    await applyResolvedBudgetAssignment(transaction, findMatchedBudgetItemId(transaction, matchers));
  }
}
