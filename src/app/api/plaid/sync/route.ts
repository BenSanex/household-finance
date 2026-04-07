import { NextResponse } from "next/server";
import { syncPlaidConnections } from "@/lib/plaid/client";

export async function POST() {
  try {
    const result = await syncPlaidConnections();

    if (!result.configured) {
      return NextResponse.json(
        {
          ...result,
          message: "Plaid is not configured."
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ...result,
      message: `Synced ${result.connectionsSynced} connection${result.connectionsSynced === 1 ? "" : "s"}, ${result.transactionsSynced} transactions, and ${result.holdingsSynced} holdings.`
    });
  } catch (error) {
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Plaid sync failed."
      },
      { status: 500 }
    );
  }
}
