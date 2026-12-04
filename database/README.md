# pixGallery database

Owns everything about the database: the Prisma schema, migrations, the local
Postgres (Docker) and seed data.

- **Local:** Postgres 17 in Docker (same major version as Supabase) + Mailpit to catch emails.
- **Production:** Supabase Postgres. Only the connection strings differ.

The backend doesn't keep its own copy of the schema. It generates its Prisma client
from `prisma/schema.prisma` into `backend/src/generated/prisma`.

## Local setup

Requires Docker Desktop and Node 22+.

```bash
cd database
cp .env.example .env
npm install
npm run setup     # start Postgres + Mailpit, apply migrations, seed
```

| Service       | URL / connection                                            |
| ------------- | ----------------------------------------------------------- |
| Postgres      | `postgresql://postgres:postgres@localhost:54332/pixgallery` |
| Mailpit inbox | http://localhost:8025 (OTP emails land here)                |
| Prisma Studio | `npm run studio`                                            |

Port 54332 avoids a native Postgres (5432) and a Supabase CLI stack (54322).

### Seeded accounts

| Role         | Email                           | Password      |
| ------------ | ------------------------------- | ------------- |
| admin        | `admin@pixgallery.local`        | `password123` |
| photographer | `photographer@pixgallery.local` | `password123` |

The seed refuses to run against a non-local database.

## Scripts

| Script            | What it does                                              |
| ----------------- | --------------------------------------------------------- |
| `npm run up`      | Start Postgres + Mailpit and wait until healthy           |
| `npm run down`    | Stop them (data is kept in the `db-data` volume)          |
| `npm run migrate` | Create + apply a migration after editing `schema.prisma`  |
| `npm run deploy`  | Apply pending migrations (no prompts; used for production) |
| `npm run seed`    | Seed local users                                          |
| `npm run reset`   | Drop the local DB, re-apply all migrations, re-seed       |
| `npm run studio`  | Browse data in Prisma Studio                              |

To wipe everything, volume included: `docker compose down -v`.

## Changing the schema

1. Edit `prisma/schema.prisma`.
2. `npm run migrate -- --name describe_change` creates and applies a migration locally.
3. In `backend/`, run `npx prisma generate` (or restart `npm install` / `npm run build`) so the client picks up the change.
4. Commit the migration folder. Production gets it with `npm run deploy`.

Don't edit tables by hand in the Supabase SQL editor; it causes drift between environments.

## Production (Supabase)

Point `database/.env` (or your CI environment) at Supabase
(Project Settings > Database > Connect):

| Variable       | Value                                                     |
| -------------- | --------------------------------------------------------- |
| `DATABASE_URL` | Transaction pooler, port **6543**, with `?pgbouncer=true` |
| `DIRECT_URL`   | Session/direct connection, port **5432** (used by migrate) |

### One-time: baseline the existing Supabase database

The production tables were created by hand from SQL that matches
`prisma/migrations/0_init` exactly. Mark that migration as already applied:

```bash
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
# ^ should print nothing (or only an empty schema line). If it prints changes,
#   production has drifted: review and apply that SQL first.
npx prisma migrate resolve --applied 0_init
```

After that, run `npm run deploy` on every release, before the new backend starts.
