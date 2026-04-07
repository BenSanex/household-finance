import { NextResponse } from "next/server";
import { z } from "zod";
import { BudgetItemType, RuleField } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getPrimaryHousehold, ensureHousehold } from "@/lib/db/bootstrap";
import { reapplyBudgetMatchersForHousehold } from "@/lib/budget/service";

const schema = z.object({
  name: z.string().min(1),
  type: z.enum(["fixed_expense", "flexible", "savings_goal"]),
  targetAmount: z.coerce.number().positive(),
  notes: z.string().trim().optional(),
  matcherField: z.enum(["merchant", "account", "category"]).optional(),
  matcherPattern: z.string().trim().optional()
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "Budget item payload is invalid." }, { status: 400 });
  }

  if (!(await ensureHousehold())) {
    return NextResponse.json({
      persisted: false,
      message: "Database is not configured. Budget item was validated but not stored."
    });
  }

  const household = await getPrimaryHousehold();
  if (!household) {
    return NextResponse.json({ message: "Household not found." }, { status: 500 });
  }

  const hasMatcher = Boolean(parsed.data.matcherField && parsed.data.matcherPattern);
  const item = await prisma.budgetItem.create({
    data: {
      householdId: household.id,
      name: parsed.data.name.trim(),
      type: parsed.data.type as BudgetItemType,
      targetAmount: parsed.data.targetAmount,
      notes: parsed.data.notes?.trim() || undefined,
      matchers: hasMatcher
        ? {
            create: {
              field: parsed.data.matcherField as RuleField,
              operator: "contains",
              pattern: parsed.data.matcherPattern!.trim()
            }
          }
        : undefined
    },
    include: {
      matchers: true
    }
  });

  if (hasMatcher) {
    await reapplyBudgetMatchersForHousehold(household.id);
  }

  return NextResponse.json({
    item,
    persisted: true
  });
}
