import { NextResponse } from "next/server";
import { z } from "zod";
import { exchangeAndPersistPublicToken } from "@/lib/plaid/client";

const schema = z.object({
  publicToken: z.string().min(1)
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "publicToken is required." }, { status: 400 });
  }

  const result = await exchangeAndPersistPublicToken(parsed.data.publicToken);
  return NextResponse.json({
    itemId: result.itemId,
    configured: result.configured,
    institutionName: result.institutionName,
    accountsConnected: result.accountsConnected,
    transactionsSynced: result.transactionsSynced,
    holdingsSynced: result.holdingsSynced
  });
}
