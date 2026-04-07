import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { ensureHousehold, getPrimaryHousehold } from "@/lib/db/bootstrap";

const schema = z.object({
  name: z.string().min(1),
  field: z.enum(["merchant", "account", "category"]),
  pattern: z.string().min(1),
  assignMember: z.enum(["ben", "genesis", "shared"]).optional(),
  normalizedCategory: z.string().optional()
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "Rule payload is invalid." }, { status: 400 });
  }

  if (!(await ensureHousehold())) {
    return NextResponse.json({
      rule: parsed.data,
      persisted: false,
      message: "Database is not configured. Rule payload validated but was not stored."
    });
  }

  const household = await getPrimaryHousehold();
  if (!household) {
    return NextResponse.json({ message: "Household not found." }, { status: 500 });
  }

  const rule = await prisma.rule.create({
    data: {
      householdId: household.id,
      name: parsed.data.name,
      field: parsed.data.field,
      operator: "contains",
      pattern: parsed.data.pattern,
      assignMember: parsed.data.assignMember,
      normalizedCategory: parsed.data.normalizedCategory
    }
  });

  return NextResponse.json({
    rule,
    persisted: true
  });
}
