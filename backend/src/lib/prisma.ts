import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set.");
}

// Supabase requires SSL; a local Docker Postgres doesn't support it.
// Skip SSL for local hosts or when the URL says sslmode=disable.
function shouldUseSsl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.searchParams.get("sslmode") === "disable") return false;
    return !["localhost", "127.0.0.1", "::1", "db"].includes(parsed.hostname);
  } catch {
    return true;
  }
}

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: shouldUseSsl(databaseUrl) ? { rejectUnauthorized: false } : false,
});

const adapter = new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
