// Runs a Prisma CLI command against production (Supabase), using
// database/.env.production instead of database/.env.
//
//   npm run prod:status     which migrations Supabase has / is missing
//   npm run prod:baseline   one-time: mark 0_init as applied (tables made by hand)
//   npm run prod:deploy     apply pending migrations
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const envFile = path.join(root, ".env.production");

if (!existsSync(envFile)) {
  console.error("Missing database/.env.production. Copy the Supabase block from .env.example into it first.");
  process.exit(1);
}

// Show where we're about to connect (never the password).
const direct = readFileSync(envFile, "utf8").match(/^DIRECT_URL\s*=\s*"?([^"\n]+)"?/m)?.[1];
if (!direct) {
  console.error("database/.env.production has no DIRECT_URL.");
  process.exit(1);
}
let host = "?";
try {
  const url = new URL(direct);
  host = `${url.hostname}:${url.port || 5432}`;
  if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
    console.error(".env.production points at localhost; it should be your Supabase database.");
    process.exit(1);
  }
} catch {
  console.error("DIRECT_URL in database/.env.production isn't a valid URL (special characters in the password must be URL-encoded).");
  process.exit(1);
}
console.log(`→ Supabase (${host}): prisma ${process.argv.slice(2).join(" ")}\n`);

// dotenv never overrides variables that are already set, so drop any local ones.
const env = { ...process.env, DOTENV_CONFIG_PATH: envFile };
delete env.DATABASE_URL;
delete env.DIRECT_URL;

const result = spawnSync("npx", ["prisma", ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit",
  shell: process.platform === "win32",
  env,
});
process.exit(result.status ?? 1);
