import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { ensureHousehold, hashToken } from "@/lib/db/bootstrap";

const SESSION_COOKIE = "household_finance_session";
const DEV_CODES = new Map<string, { code: string; expiresAt: number }>();

function sha256(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export async function issueLoginCode(email: string) {
  const code = randomBytes(3).toString("hex").toUpperCase();
  const normalizedEmail = email.toLowerCase();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  if (await ensureHousehold()) {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    });

    if (!user) {
      return null;
    }

    await prisma.loginCode.create({
      data: {
        userId: user.id,
        codeHash: sha256(code),
        expiresAt
      }
    });
  }

  DEV_CODES.set(email.toLowerCase(), {
    code,
    expiresAt: expiresAt.getTime()
  });
  return {
    code,
    codeHash: sha256(code),
    expiresAt
  };
}

export async function verifyLoginCode(email: string, code: string) {
  const normalizedEmail = email.toLowerCase();

  if (await ensureHousehold()) {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        loginCodes: {
          where: {
            consumedAt: null,
            expiresAt: {
              gt: new Date()
            }
          },
          orderBy: { createdAt: "desc" },
          take: 1
        }
      }
    });

    const latestCode = user?.loginCodes[0];
    if (latestCode && latestCode.codeHash === sha256(code.toUpperCase())) {
      await prisma.loginCode.update({
        where: { id: latestCode.id },
        data: { consumedAt: new Date() }
      });
      return true;
    }
  }

  const record = DEV_CODES.get(normalizedEmail);

  if (!record || record.expiresAt < Date.now()) {
    return false;
  }

  const isMatch = sha256(record.code) === sha256(code.toUpperCase());
  if (isMatch) {
    DEV_CODES.delete(email.toLowerCase());
  }
  return isMatch;
}

export async function createSession(email: string) {
  const token = randomBytes(24).toString("hex");
  const store = await cookies();

  if (await ensureHousehold()) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      throw new Error("User not found for session creation.");
    }

    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    });
  }

  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });

  return { email, token };
}

export async function getSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  if (await ensureHousehold()) {
    const session = await prisma.session.findUnique({
      where: {
        tokenHash: hashToken(token)
      },
      include: {
        user: true
      }
    });

    if (!session || session.expiresAt < new Date()) {
      return null;
    }

    return {
      token,
      email: session.user.email
    };
  }

  return { token, email: "ben@example.com" };
}

export async function getCurrentUser() {
  const session = await getSession();

  if (!session) {
    return null;
  }

  if (await ensureHousehold()) {
    return prisma.user.findUnique({
      where: { email: session.email.toLowerCase() }
    });
  }

  return {
    id: "dev-user",
    email: session.email,
    householdId: "dev-household",
    displayName: "Ben",
    member: "ben"
  };
}

export async function clearSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
