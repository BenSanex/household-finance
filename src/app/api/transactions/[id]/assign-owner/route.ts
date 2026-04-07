import { NextResponse } from "next/server";
import { z } from "zod";
import { AttributionSource, HouseholdMember } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ensureHousehold } from "@/lib/db/bootstrap";

const schema = z.object({
  member: z.enum(["ben", "genesis", "shared"])
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const body = await request.json();
  const parsed = schema.safeParse(body);
  const params = await context.params;

  if (!parsed.success) {
    return NextResponse.json({ message: "member must be ben, genesis, or shared." }, { status: 400 });
  }

  if (!(await ensureHousehold())) {
    return NextResponse.json({
      id: params.id,
      member: parsed.data.member,
      persisted: false,
      message: "Database is not configured. Owner update validated but was not stored."
    });
  }

  const attribution = await prisma.transactionAttribution.upsert({
    where: { transactionId: params.id },
    update: {
      member: parsed.data.member as HouseholdMember,
      source: AttributionSource.manual
    },
    create: {
      transactionId: params.id,
      member: parsed.data.member as HouseholdMember,
      source: AttributionSource.manual
    }
  });

  return NextResponse.json({
    id: params.id,
    member: attribution.member.toLowerCase(),
    persisted: true
  });
}
