export type HouseholdMember = "ben" | "genesis" | "shared";

export type ConnectionState = "healthy" | "needs_update" | "error" | "syncing";

export type OverviewMetric = {
  label: string;
  value: string;
  change: string;
  tone: "positive" | "neutral" | "negative";
};

export type FlowNode = {
  id: string;
  label: string;
  amount: number;
  color: string;
  layer: 0 | 1 | 2 | 3;
};

export type FlowEdge = {
  from: string;
  to: string;
  amount: number;
};

export type TrendPoint = {
  label: string;
  value: number;
};

export type BudgetBucket = {
  category: string;
  spent: number;
  budget: number;
  ownerMix: Record<HouseholdMember, number>;
};

export type BudgetItemType = "fixed_expense" | "flexible" | "savings_goal";

export type BudgetItemRow = {
  id: string;
  name: string;
  type: BudgetItemType;
  targetAmount: number;
  spentAmount: number;
  remainingAmount: number;
  progress: number;
  transactionCount: number;
  matcherSummary: string[];
  notes: string | null;
};

export type BudgetAssignmentRow = {
  id: string;
  date: string;
  merchant: string;
  account: string;
  amount: number;
  category: string;
  budgetItemId: string | null;
  budgetItemName: string | null;
};

export type BudgetPlannerData = {
  fixedExpenses: BudgetItemRow[];
  flexibleBuckets: BudgetItemRow[];
  savingsGoals: BudgetItemRow[];
  unassignedTransactions: BudgetAssignmentRow[];
};

export type TransactionRow = {
  id: string;
  date: string;
  merchant: string;
  account: string;
  amount: number;
  category: string;
  member: HouseholdMember;
  source: "rule" | "manual";
  budgetItemId: string | null;
  budgetItem: string | null;
};

export type AccountCard = {
  id: string;
  institution: string;
  name: string;
  mask: string;
  kind: "depository" | "credit" | "investment" | "loan";
  balance: number;
  status: ConnectionState;
};

export type ConnectionRow = {
  id: string;
  institution: string;
  status: ConnectionState;
  accountCount: number;
  accountsLabel: string;
  lastSyncAt: string | null;
  lastWebhookAt: string | null;
};

export type HoldingRow = {
  symbol: string;
  name: string;
  quantity: number;
  marketValue: number;
  allocation: number;
};

export type RuleRow = {
  id: string;
  name: string;
  field: "merchant" | "account" | "category";
  operator: string;
  pattern: string;
  normalizedCategory: string | null;
  assignMember: HouseholdMember | null;
  priority: number;
  active: boolean;
  updatedAt: string;
};

export type DashboardData = {
  metrics: OverviewMetric[];
  netWorthTrend: TrendPoint[];
  spendingTrend: TrendPoint[];
  flow: {
    nodes: FlowNode[];
    edges: FlowEdge[];
  };
  budgetBuckets: BudgetBucket[];
  recentTransactions: TransactionRow[];
  accounts: AccountCard[];
  holdings: HoldingRow[];
};
