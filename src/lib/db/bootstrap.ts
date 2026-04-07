import { createHash } from "node:crypto";
import { Prisma, HouseholdMember } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const DEFAULT_HOUSEHOLD_NAME = "Ben + Genesis";
const DEFAULT_USERS = [
  { email: "ben@example.com", displayName: "Ben", member: HouseholdMember.ben },
  { email: "genesis@example.com", displayName: "Genesis", member: HouseholdMember.genesis }
];

let databaseReadyPromise: Promise<boolean> | null = null;
let householdPromise: Promise<boolean> | null = null;

function decimal(value: number) {
  return new Prisma.Decimal(value);
}

function sha256(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export function hashToken(token: string) {
  return sha256(token);
}

export async function isDatabaseReady() {
  if (databaseReadyPromise) {
    return databaseReadyPromise;
  }

  databaseReadyPromise = (async () => {
    if (!process.env.DATABASE_URL) {
      return false;
    }

    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      console.warn("Database unavailable.", error);
      return false;
    }
  })();

  return databaseReadyPromise;
}

export async function ensureHousehold() {
  if (householdPromise) {
    return householdPromise;
  }

  householdPromise = (async () => {
    if (!(await isDatabaseReady())) {
      return false;
    }

    const existingHousehold = await prisma.household.findFirst({
      orderBy: { createdAt: "asc" },
      include: {
        users: true
      }
    });

    if (existingHousehold && existingHousehold.users.length >= DEFAULT_USERS.length) {
      await prisma.household.update({
        where: { id: existingHousehold.id },
        data: {
          name: DEFAULT_HOUSEHOLD_NAME
        }
      });

      for (const user of DEFAULT_USERS) {
        await prisma.user.updateMany({
          where: {
            householdId: existingHousehold.id,
            member: user.member
          },
          data: {
            email: user.email,
            displayName: user.displayName
          }
        });
      }

      return true;
    }

    if (existingHousehold) {
      await prisma.$transaction([
        prisma.session.deleteMany({
          where: {
            user: {
              householdId: existingHousehold.id
            }
          }
        }),
        prisma.loginCode.deleteMany({
          where: {
            user: {
              householdId: existingHousehold.id
            }
          }
        }),
        prisma.user.deleteMany({ where: { householdId: existingHousehold.id } }),
        prisma.household.update({
          where: { id: existingHousehold.id },
          data: {
            name: DEFAULT_HOUSEHOLD_NAME,
            users: {
              create: DEFAULT_USERS
            }
          }
        })
      ]);
      return true;
    }

    await prisma.household.create({
      data: {
        name: DEFAULT_HOUSEHOLD_NAME,
        users: {
          create: DEFAULT_USERS
        }
      }
    });

    return true;
  })();

  return householdPromise;
}

export async function getPrimaryHousehold() {
  if (!(await ensureHousehold())) {
    return null;
  }

  return prisma.household.findFirst({
    orderBy: { createdAt: "asc" },
    include: {
      users: true
    }
  });
}
