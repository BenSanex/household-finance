import { NextResponse } from "next/server";
import { getAccounts, getNetWorthTrend } from "@/lib/domain/repository";

export async function GET() {
  return NextResponse.json({
    trend: await getNetWorthTrend(),
    accounts: await getAccounts()
  });
}
