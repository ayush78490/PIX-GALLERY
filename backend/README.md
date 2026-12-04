# pixGallery API (backend)

Next.js API routes + Prisma. The schema, migrations and local database live in
[`../database`](../database/README.md); this package only generates the Prisma
client from that schema (into `src/generated/prisma`, gitignored).

## Local setup

Start the database first (see `../database/README.md`), then:

```bash
cd backend
cp .env.example .env            # defaults match the local database
npm install --legacy-peer-deps  # also generates the Prisma client
npm run dev                     # http://localhost:3001 (health: /api/health)
```

The frontend runs on http://localhost:3000 and calls this API on 3001.
Emails (OTP codes) go to Mailpit at http://localhost:8025.

## Production (Supabase)

Set these in the host's environment:

- `DATABASE_URL`: Supabase transaction pooler (port 6543, `?pgbouncer=true`).
  SSL is turned on automatically for any non-localhost database.
- `NEXTAUTH_SECRET` (a real random value), `NEXTAUTH_URL`, `FRONTEND_URL`,
  Google OAuth and SMTP credentials. See `.env.example`.

`npm run build` regenerates the Prisma client from `../database/prisma/schema.prisma`,
so the deploy needs the whole repo, not just this folder. Apply migrations from
`database/` (`npm run deploy`) before the new backend starts.

## Known issues

- `npm install` needs `--legacy-peer-deps`: `nodemailer@8` conflicts with
  `next-auth`'s optional peer range (`^7`).
