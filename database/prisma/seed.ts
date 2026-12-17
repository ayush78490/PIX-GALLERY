// Local development seed. Run with: npm run seed
// Creates verified, active users so you can log in without the OTP flow.
// Safe to re-run: existing users are left untouched.
// Refuses to run against a non-local database.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { Client } from "pg";

const PASSWORD = "password123";

const users = [
  { email: "admin@pixgallery.local", name: "Local Admin", role: "admin" },
  { email: "photographer@pixgallery.local", name: "Demo Photographer", role: "photographer" },
  // Event company: its workspace row is created on first visit to /workspace.
  { email: "planner@pixgallery.local", name: "Demo Events Co", role: "organization" },
];

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "::1", "db"].includes(host)) {
    throw new Error(`Refusing to seed non-local database host "${host}".`);
  }

  const db = new Client({ connectionString: url });
  await db.connect();
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  try {
    for (const u of users) {
      await db.query("BEGIN");
      const inserted = await db.query<{ id: string }>(
        `INSERT INTO "User" ("id", "email", "name", "role", "status", "emailVerified", "passwordHash", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, 'active', now(), $4, now())
         ON CONFLICT ("email") DO NOTHING
         RETURNING "id"`,
        [u.email, u.name, u.role, passwordHash],
      );
      if (inserted.rows[0]) {
        await db.query(
          `INSERT INTO "Profile" ("id", "userId", "displayName", "contactEmail", "updatedAt")
           VALUES (gen_random_uuid()::text, $1, $2, $3, now())`,
          [inserted.rows[0].id, u.name, u.email],
        );
      }
      await db.query("COMMIT");
      console.log(`  ${u.role.padEnd(12)} ${u.email} / ${PASSWORD}`);
    }
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
