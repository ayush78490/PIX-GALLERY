// The schema and migrations live in ../database. The backend only generates
// the Prisma client from that schema (npm install / npm run build do this).
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "../database/prisma/schema.prisma",
});
