import { NextResponse } from "next/server";
import { z } from "zod";
import { sandboxCreateAndPersistItem } from "@/lib/plaid/client";

const schema = z.object({
  institutionId: z.string().min(1).optional(),
  username: z.string().min(1).optional(),
  password: z.string().min(1).optional()
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "Sandbox Plaid payload is invalid." }, { status: 400 });
  }

  const result = await sandboxCreateAndPersistItem(parsed.data);

  if (!result.configured) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json(result);
}
