import { NextResponse } from "next/server";
import { z } from "zod";
import { BudgetAssignmentSource } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ensureHousehold } from "@/lib/db/bootstrap";

const schema = z.object({
  budgetItemId: z.string().min(1).nullable()
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  const params = await context.params;

  if (!parsed.success) {
    return NextResponse.json({ message: "budgetItemId must be a string or null." }, { status: 400 });
  }

  if (!(await ensureHousehold())) {
    return NextResponse.json({
      id: params.id,
      budgetItemId: parsed.data.budgetItemId,
      persisted: false,
      message: "Database is not configured. Budget assignment was validated but not stored."
    });
  }

  const transaction = await prisma.transaction.update({
    where: { id: params.id },
    data: {
      budgetItemId: parsed.data.budgetItemId,
      budgetAssignmentSource: parsed.data.budgetItemId ? BudgetAssignmentSource.manual : null
    },
    include: {
      budgetItem: true
    }
  });

  return NextResponse.json({
    id: transaction.id,
    budgetItemId: transaction.budgetItemId,
    budgetItemName: transaction.budgetItem?.name ?? null,
    persisted: true
  });
}
