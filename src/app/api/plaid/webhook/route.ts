import { NextResponse } from "next/server";
import { z } from "zod";
import { markConnectionStatus } from "@/lib/plaid/client";

const webhookSchema = z.object({
  item_id: z.string().optional(),
  webhook_type: z.string().optional(),
  webhook_code: z.string().optional()
});

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = webhookSchema.safeParse(payload);

  if (parsed.success && parsed.data.item_id) {
    if (parsed.data.webhook_type === "ITEM" && parsed.data.webhook_code === "ERROR") {
      await markConnectionStatus(parsed.data.item_id, "error");
    }

    if (parsed.data.webhook_type === "ITEM" && parsed.data.webhook_code === "LOGIN_REPAIRED") {
      await markConnectionStatus(parsed.data.item_id, "healthy");
    }
  }

  console.log("Plaid webhook received", payload);
  return NextResponse.json({ ok: true });
}
