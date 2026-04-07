CREATE TYPE "BudgetItemType" AS ENUM ('fixed_expense', 'flexible', 'savings_goal');

CREATE TYPE "BudgetAssignmentSource" AS ENUM ('rule', 'manual');

CREATE TABLE "BudgetItem" (
    "id" TEXT NOT NULL,
    "householdId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "BudgetItemType" NOT NULL,
    "targetAmount" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BudgetMatcher" (
    "id" TEXT NOT NULL,
    "budgetItemId" TEXT NOT NULL,
    "field" "RuleField" NOT NULL,
    "operator" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 100,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetMatcher_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Transaction"
ADD COLUMN     "budgetItemId" TEXT,
ADD COLUMN     "budgetAssignmentSource" "BudgetAssignmentSource";

ALTER TABLE "BudgetItem" ADD CONSTRAINT "BudgetItem_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BudgetMatcher" ADD CONSTRAINT "BudgetMatcher_budgetItemId_fkey" FOREIGN KEY ("budgetItemId") REFERENCES "BudgetItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_budgetItemId_fkey" FOREIGN KEY ("budgetItemId") REFERENCES "BudgetItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "BudgetItem_householdId_active_idx" ON "BudgetItem"("householdId", "active");
CREATE INDEX "BudgetMatcher_budgetItemId_active_priority_idx" ON "BudgetMatcher"("budgetItemId", "active", "priority");
CREATE INDEX "Transaction_householdId_budgetItemId_postedAt_idx" ON "Transaction"("householdId", "budgetItemId", "postedAt");
