# Deploying the PixGallery API to AWS

The API runs as a Docker container on **Amazon ECS Express Mode** (Fargate + a
load balancer with HTTPS, created for you). App Runner is closed to new
customers since 30 April 2026; Express Mode is what AWS recommends instead.

Use **Sydney (`ap-southeast-2`)**: the *Building Momentum* AWS project only
allows its own region (registry login fails elsewhere with "explicit deny in a
service control policy"). Put the Supabase database in the same region, since
every API request talks to it.

## 0. Before you start

- An AWS account, with the [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
  installed and signed in (`aws configure`, region `ap-southeast-2`).
- Docker Desktop running.
- Supabase migrations applied: `cd database && npm run prod:deploy`
  (see `database/README.md`).
- Where the site runs. Without a domain of your own, use **Vercel** for the
  frontend (step 7): it passes `/api/*` through to AWS, so everything works on
  `https://<app>.vercel.app`. Below, `<site>` means that address.

## 1. Build the image

From the **repository root** (the image needs `database/prisma/schema.prisma`):

```bash
docker build -f backend/Dockerfile --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_FRONTEND_URL=https://<site> \
  -t pixgallery-api .
```

Optional local check: `docker run --env-file <file> -p 3001:3001 pixgallery-api`,
then open http://localhost:3001/api/health. (The env file must have no quotes
around values.)

## 2. Push it to Amazon ECR

```bash
# once: create the repository
aws ecr create-repository --repository-name pixgallery-api --region ap-southeast-2

# each release
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGISTRY=$ACCOUNT.dkr.ecr.ap-southeast-2.amazonaws.com
aws ecr get-login-password --region ap-southeast-2 | docker login --username AWS --password-stdin $REGISTRY
TAG=$(git rev-parse --short HEAD)
docker tag pixgallery-api $REGISTRY/pixgallery-api:$TAG
docker push $REGISTRY/pixgallery-api:$TAG
```

PowerShell (Windows Terminal) version of the same:

```powershell
$env:AWS_PROFILE = "pixgallery"
$ACCOUNT  = aws sts get-caller-identity --query Account --output text
$REGISTRY = "$ACCOUNT.dkr.ecr.ap-southeast-2.amazonaws.com"
# once (or create it in the console: ECR → Create repository, region Sydney)
aws ecr create-repository --repository-name pixgallery-api --region ap-southeast-2
aws ecr get-login-password --region ap-southeast-2 | docker login --username AWS --password-stdin $REGISTRY
docker tag pixgallery-api "$REGISTRY/pixgallery-api:v1"     # v2, v3… for later releases
docker push "$REGISTRY/pixgallery-api:v1"
```

## 3. Create the service (once)

AWS console → **Elastic Container Service** → **Express mode** → **Create**:

| Setting            | Value                                                  |
| ------------------ | ------------------------------------------------------ |
| Image URI          | `<REGISTRY>/pixgallery-api:<TAG>` from step 2           |
| Container port     | `3001`                                                 |
| Health check path  | `/api/health`                                          |
| CPU / memory       | 0.5 vCPU / 1 GB is plenty to start                     |
| Roles              | let the console create the task-execution and infrastructure roles |
| Environment        | the variables in step 4                                |

When it finishes, the service has an HTTPS URL. Open `<url>/api/health`: it
should answer `{"ok":true,"service":"pixgallery-api"}`.

## 4. Environment variables

Put secrets (marked 🔒) in **AWS Secrets Manager** and reference them from the
service, rather than pasting them as plain variables.

| Variable                | Value                                                                 |
| ----------------------- | --------------------------------------------------------------------- |
| `DATABASE_URL` 🔒       | Supabase **transaction pooler** URL (port 6543), no extra `?` options   |
| `NEXTAUTH_SECRET` 🔒    | a new long random string (`openssl rand -base64 32`), not the local one |
| `AUTH_URL` and `NEXTAUTH_URL` | `https://<site>/api/auth` (Google sign-in goes through the site) |
| `AUTH_TRUST_HOST`       | `true` (the app sits behind the load balancer)                         |
| `FRONTEND_URL`          | the site's URL, `https://<site>` (CORS + redirects)                    |
| `NEXT_PUBLIC_FRONTEND_URL` | same as `FRONTEND_URL`                                              |
| `GOOGLE_CLIENT_ID`      | Google OAuth client                                                     |
| `GOOGLE_CLIENT_SECRET` 🔒 | Google OAuth client secret                                            |
| `GOOGLE_DRIVE_API_KEY` 🔒 | Drive API key                                                          |
| `SMTP_HOST` / `SMTP_PORT` | `smtp.gmail.com` / `587`                                             |
| `SMTP_USER`             | the Gmail address                                                       |
| `SMTP_PASS` 🔒          | the Google app password                                                 |
| `SMTP_FROM_NAME`        | `PixGallery`                                                            |

Changing `NEXTAUTH_SECRET` signs everyone out, which is expected the first time.

## 5. Google Cloud console

APIs & Services → Credentials → your OAuth client:

- **Authorised redirect URI:** `https://<site>/api/auth/callback/google`
- **Authorised JavaScript origin:** `https://<site>`

## 6. Why the site proxies the API

Google sign-in keeps its session in a cookie set by the API. Browsers block
cookies between unrelated domains such as `*.vercel.app` and `*.on.aws`, so the
site forwards `/api/*`, `/auth/google` and `/auth/signin` to AWS
(`frontend/next.config.ts`, switched on by `BACKEND_ORIGIN`). To the browser it's
all one domain. Email + password login would work either way; Google sign-in
needs this.

## 7. Frontend on Vercel

1. Vercel → **Add New → Project** → import the Git repository.
2. **Root Directory:** `frontend` (framework is detected as Next.js).
3. **Environment variables** (Production):

   | Variable                   | Value                                         |
   | -------------------------- | --------------------------------------------- |
   | `BACKEND_ORIGIN`           | the Express Mode URL from step 3, no trailing `/` |
   | `NEXT_PUBLIC_BACKEND_URL`  | `https://<site>` (the site itself)            |
   | `NEXT_PUBLIC_FRONTEND_URL` | `https://<site>`                              |

4. Deploy. Vercel shows the address; if it differs from what you used for
   `<site>`, update `FRONTEND_URL` / `AUTH_URL` / `NEXTAUTH_URL` on AWS and the
   Google redirect URI to match. Use the stable production address (Project →
   Settings → Domains, e.g. `pixgallery.vercel.app`), not a per-deployment one.

These are read at build time, so **redeploy** after changing them.

Later, with a domain of your own, add it in Vercel (Settings → Domains) and
replace `<site>` everywhere above; nothing else changes.

## Releasing a new version

```bash
cd database && npm run prod:deploy && cd ..   # migrations first
# build + push a new tag (steps 1–2)
```

Then in the console: ECS → your Express Mode service → **Update** → new image
URI. (The CLI equivalent is `aws ecs update-express-gateway-service`; see
`aws ecs update-express-gateway-service help` for its options.)

Express Mode rolls out the new image gradually and keeps the old one if the
health check fails.
