import { getBudgetPlannerRows, loadLiveDashboardData } from "@/lib/domain/live-repository";
import type {
  AccountCard,
  BudgetPlannerData,
  BudgetBucket,
  ConnectionRow,
  DashboardData,
  HoldingRow,
  RuleRow,
  TransactionRow,
  TrendPoint
} from "@/lib/domain/types";
import { getConnectionRows, getRuleRows, getTransactionRows } from "@/lib/domain/live-repository";

export async function getDashboardData(): Promise<DashboardData> {
  return loadLiveDashboardData();
}

export async function getOverviewMetrics() {
  const data = await getDashboardData();
  return data.metrics;
}

export async function getRecentTransactions(): Promise<TransactionRow[]> {
  return getTransactionRows();
}

export async function getBudgetBuckets(): Promise<BudgetBucket[]> {
  const data = await getDashboardData();
  return data.budgetBuckets;
}

export async function getAccounts(): Promise<AccountCard[]> {
  const data = await getDashboardData();
  return data.accounts;
}

export async function getHoldings(): Promise<HoldingRow[]> {
  const data = await getDashboardData();
  return data.holdings;
}

export async function getNetWorthTrend(): Promise<TrendPoint[]> {
  const data = await getDashboardData();
  return data.netWorthTrend;
}

export async function getSpendingTrend(): Promise<TrendPoint[]> {
  const data = await getDashboardData();
  return data.spendingTrend;
}

export async function getConnections(): Promise<ConnectionRow[]> {
  return getConnectionRows();
}

export async function getRules(): Promise<RuleRow[]> {
  return getRuleRows();
}

export async function getBudgetPlannerData(): Promise<BudgetPlannerData> {
  return getBudgetPlannerRows();
}
