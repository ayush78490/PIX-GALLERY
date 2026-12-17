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

Production settings live in `database/.env.production` (git-ignored), never in
`database/.env`, so `seed` / `reset` can't touch production. The `prod:*`
scripts load that file instead of `.env` and print which host they target.

### 1. Connection strings

In Supabase open your project → **Connect** (top bar) → connection strings, and
create `database/.env.production`:

```env
# Transaction pooler, port 6543 (what the backend uses at runtime)
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres"
# Session pooler, port 5432 (used by migrations)
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
```

URL-encode special characters in the password (`@` → `%40`, `#` → `%23`, `/` → `%2F`),
or reset the database password (Project Settings → Database) to letters and digits.

### 2. Bring the schema up to date

```bash
npm run prod:status
```

- **Empty project** (no tables yet): run `npm run prod:deploy`. It creates every
  table from `0_init` onward.
- **Existing tables made by hand** from the `0_init` SQL (status says `0_init`
  and the rest are "not yet applied", and Table Editor already shows `User`,
  `Event`, …): mark the baseline once, then deploy:

  ```bash
  npm run prod:baseline   # records 0_init as applied, changes no tables
  npm run prod:deploy     # applies 1_… onwards
  ```

`npm run prod:status` should then say *Database schema is up to date*.

### 3. Point the backend at it

In the backend's production environment (hosting dashboard, or `backend/.env`
when testing against production locally):

```env
DATABASE_URL="<the same transaction pooler URL, port 6543>"
```

Leave out `sslmode` / `pgbouncer` query parameters: `backend/src/lib/prisma.ts`
turns SSL on by itself for any non-local host.

### On every release

Run `npm run prod:deploy` before the new backend starts. Seed data is local only:
create real accounts by signing up.
