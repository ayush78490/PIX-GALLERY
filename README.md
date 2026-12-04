# pixGallery

| Folder                                | What it is                                                     | Local URL             |
| ------------------------------------- | -------------------------------------------------------------- | --------------------- |
| [`database/`](database/README.md)     | Prisma schema, migrations, local Postgres (Docker), seed data  | `localhost:54332`     |
| [`backend/`](backend/README.md)       | Next.js API                                                    | http://localhost:3001 |
| [`frontend/`](frontend/README.md)     | Next.js web app                                                | http://localhost:3000 |

Production database: Supabase.

## Run everything locally

```bash
cd database && cp .env.example .env && npm install && npm run setup
cd ../backend && cp .env.example .env && npm install --legacy-peer-deps && npm run dev
cd ../frontend && npm install && npm run dev     # in another terminal
```

Log in with `admin@pixgallery.local` / `password123`. Emails land in Mailpit at http://localhost:8025.
