import { NextResponse } from "next/server";
import { z } from "zod";
import { sendEmail } from "@/lib/auth/email";
import { issueLoginCode } from "@/lib/auth/session";

const schema = z.object({
  email: z.string().email()
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ message: "A valid email is required." }, { status: 400 });
  }

  const { email } = parsed.data;
  const issued = await issueLoginCode(email);

  if (!issued) {
    return NextResponse.json({ message: "That email is not part of this household yet." }, { status: 404 });
  }

  const { code } = issued;

  await sendEmail({
    to: email,
    subject: "Your Household Finance sign-in code",
    html: `<p>Your code is <strong>${code}</strong>.</p>`,
    text: `Your code is ${code}.`
  });

  return NextResponse.json({
    message: "Code issued. If email delivery is not configured yet, check the server logs."
  });
}
