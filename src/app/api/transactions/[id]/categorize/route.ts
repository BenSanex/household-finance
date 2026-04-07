import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { applyBudgetMatchersForTransaction } from "@/lib/budget/service";
import { ensureHousehold } from "@/lib/db/bootstrap";

const schema = z.object({
  category: z.string().min(1)
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const body = await request.json();
  const parsed = schema.safeParse(body);
  const params = await context.params;

  if (!parsed.success) {
    return NextResponse.json({ message: "category is required." }, { status: 400 });
  }

  if (!(await ensureHousehold())) {
    return NextResponse.json({
      id: params.id,
      category: parsed.data.category,
      persisted: false,
      message: "Database is not configured. Category update validated but was not stored."
    });
  }

  const transaction = await prisma.transaction.update({
    where: { id: params.id },
    data: {
      normalizedCategory: parsed.data.category
    }
  });
  await applyBudgetMatchersForTransaction(transaction.id);

  return NextResponse.json({
    id: transaction.id,
    category: transaction.normalizedCategory,
    persisted: true
  });
}
