import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, verifyLoginCode } from "@/lib/auth/session";

const schema = z.object({
  email: z.string().email(),
  code: z.string().min(4)
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "Email and code are required." }, { status: 400 });
  }

  const isValid = await verifyLoginCode(parsed.data.email, parsed.data.code);

  if (!isValid) {
    return NextResponse.json({ message: "Code is invalid or expired." }, { status: 401 });
  }

  await createSession(parsed.data.email);
  return NextResponse.json({ message: "Signed in." });
}
