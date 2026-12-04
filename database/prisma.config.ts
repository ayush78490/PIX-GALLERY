import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations need a direct connection. On Supabase that is DIRECT_URL
    // (port 5432); DATABASE_URL is the pooled one (port 6543) the backend uses
    // at runtime. Locally both point at the Docker Postgres.
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
