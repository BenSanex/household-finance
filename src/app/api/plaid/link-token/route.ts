import { NextResponse } from "next/server";
import { z } from "zod";
import { createLinkToken } from "@/lib/plaid/client";

const schema = z.object({
  accessToken: z.string().min(1).optional()
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);

  const result = await createLinkToken(parsed.success ? parsed.data.accessToken : undefined);
  return NextResponse.json({
    linkToken: result.link_token,
    expiresAt: result.expiration,
    configured: result.configured
  });
}
