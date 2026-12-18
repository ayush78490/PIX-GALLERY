# Deploy the API to a single EC2 server (no ECR)

This route doesn't need ECR or ECS permissions. You build the Docker image on
your PC, copy it to one EC2 server, and run it there behind Caddy. Caddy gets a
free HTTPS certificate automatically.

The frontend stays on Vercel and proxies `/api/*` to this server (see
`DEPLOY-AWS.md` → "Why the site proxies the API").

Server files: [`deploy/ec2/`](deploy/ec2/) (`compose.yml`, `Caddyfile`, `api.env.example`).

> Region: the project account only allows **ap-southeast-2 (Sydney)**. Pick it
> in the console's top-right corner before every step below.

## 1. Launch the server (AWS console → EC2 → Launch instance)

| Setting | Value |
|---|---|
| Name | `pixgallery-api` |
| AMI | Ubuntu Server 24.04 LTS (x86_64) |
| Instance type | `t3.small` if it's marked free-tier eligible, otherwise `t3.micro` |
| Key pair | Create new → RSA, `.pem` → it downloads `pixgallery.pem` (keep it safe) |
| Network → Security group | Create: **SSH 22** from *My IP*, **HTTP 80** and **HTTPS 443** from *Anywhere* |
| Storage | 20 GiB gp3 |

Then go to **EC2 → Elastic IPs → Allocate**, and **Associate** it with the instance.
That way the address stays the same after a reboot. Call it `IP` below (e.g. `13.54.10.20`).

Your free API hostname is the IP with dashes plus `.sslip.io`, e.g.
`13-54-10-20.sslip.io`. It resolves to your IP, so Caddy can get a real certificate for it.

> If the launch is blocked (an SCP or IAM error), your IAM user lacks EC2 rights too.
> Launch it while signed in to the console as the account's root/admin user instead.
> Nothing here needs the `pixgallery` CLI profile.

## 2. Connect

Either use **EC2 → Instance → Connect → EC2 Instance Connect** (browser shell),
or use ssh from PowerShell. First restrict the key file so ssh accepts it:

```powershell
icacls $HOME\Downloads\pixgallery.pem /inheritance:r /grant:r "$($env:USERNAME):R"
ssh -i $HOME\Downloads\pixgallery.pem ubuntu@IP
```

## 3. Install Docker (on the server, once)

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
mkdir -p ~/pixgallery
exit   # log out and back in so the docker group applies
```

## 4. Build and copy the image (on your PC, PowerShell, repo root)

Docker Desktop must be running.

```powershell
cd D:\PIX-GALLERY
docker build -f backend/Dockerfile --platform linux/amd64 --build-arg NEXT_PUBLIC_FRONTEND_URL=https://pix-gallery.vercel.app -t pixgallery-api .
docker save pixgallery-api -o pixgallery-api.tar
scp -i $HOME\Downloads\pixgallery.pem pixgallery-api.tar backend/deploy/ec2/compose.yml backend/deploy/ec2/Caddyfile backend/deploy/ec2/api.env.example ubuntu@IP:~/pixgallery/
```

## 5. Configure and start (on the server)

```bash
cd ~/pixgallery
docker load -i pixgallery-api.tar && rm pixgallery-api.tar
cp api.env.example api.env && chmod 600 api.env
nano api.env                                 # fill in the real values (see below)
echo "API_HOST=13-54-10-20.sslip.io" > .env  # your IP, with dashes
docker compose up -d
docker compose logs -f                       # Ctrl+C to stop watching
```

What goes in `api.env`:
- `DATABASE_URL`: the Supabase **transaction pooler** URL (port 6543). Supabase's
  direct host is IPv6-only; the pooler works over IPv4.
- `NEXTAUTH_SECRET`: the same long random secret as in your local `backend/.env`.
- The Google client ID/secret.
- `SMTP_USER` and `SMTP_PASS`: your Gmail address and app password.

The rest is already set for `pix-gallery.vercel.app`.

Check it: open `https://13-54-10-20.sslip.io/api/health` in a browser. The
first request can take ~20 s while Caddy fetches the certificate.

## 6. Point Vercel at it

In Vercel → Project → Settings → Environment Variables (Production):

| Name | Value |
|---|---|
| `BACKEND_ORIGIN` | `https://13-54-10-20.sslip.io` |
| `NEXT_PUBLIC_BACKEND_URL` | `https://pix-gallery.vercel.app` |
| `NEXT_PUBLIC_FRONTEND_URL` | `https://pix-gallery.vercel.app` |

Then go to **Deployments → ⋯ → Redeploy**.

In the Google Cloud console, the authorised redirect URI must be
`https://pix-gallery.vercel.app/api/auth/callback/google`.

## Updating automatically (GitHub Actions)

`.github/workflows/deploy-backend.yml` deploys on every push to `main` that touches
`backend/` or the schema. It builds the image, pushes it to `ghcr.io`, then over SSH it
pulls the image on the server and runs `docker compose up -d`. One-time setup:

1. GitHub repo → Settings → Secrets and variables → Actions → New repository secret:
   `EC2_HOST` = `15.135.45.189`, `EC2_USER` = `ubuntu`, `EC2_SSH_KEY` = the whole
   `.pem` file (`Get-Content $HOME\Downloads\pixgallery.pem -Raw | Set-Clipboard`).
2. Security group: SSH (22) from **Anywhere-IPv4**. GitHub's runners have changing IPs;
   login is still key-only.
3. Push, or Actions → Deploy backend → Run workflow.

Migrations are not run by the workflow: run `npm run prod:deploy` in `database/` first.

## Updating by hand

Repeat step 4, then run on the server:

```bash
cd ~/pixgallery && docker load -i pixgallery-api.tar && rm pixgallery-api.tar && docker compose up -d
```

Old images pile up; clear them now and then with `docker image prune -f`.

## Notes

- **Cost.** The public IPv4 / Elastic IP costs about US$3.6 a month, plus the
  instance after the free tier. Both come out of the account's credits. Stop the
  instance when you're not using it. An Elastic IP that's attached to a stopped
  instance still costs money; release it if you tear the server down.
- **Database migrations** run from your PC (`cd database && npm run prod:deploy`),
  not on the server.
- **Email.** Gmail SMTP on port 587 works from EC2. AWS only blocks port 25.
