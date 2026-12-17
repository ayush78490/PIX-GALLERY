# PixGallery API: production image.
#
# Build from the REPOSITORY ROOT (the Prisma schema lives in ../database):
#   docker build -f backend/Dockerfile --platform linux/amd64 \
#     --build-arg NEXT_PUBLIC_FRONTEND_URL=https://pixgallery.example -t pixgallery-api .
# Run:
#   docker run --env-file backend/.env.production -p 3001:3001 pixgallery-api
#
# All configuration comes from environment variables at runtime; no .env file
# is copied into the image.

FROM node:22-bookworm-slim AS deps
WORKDIR /repo/backend
# The Prisma client is generated from ../database/prisma/schema.prisma into src/generated.
COPY database/prisma/schema.prisma /repo/database/prisma/schema.prisma
COPY backend/package.json backend/package-lock.json backend/.npmrc backend/prisma.config.ts ./
RUN npm ci

FROM deps AS build
# Baked into the (few) browser pages the API serves, e.g. /auth/signin links.
ARG NEXT_PUBLIC_FRONTEND_URL=http://localhost:3000
ENV NEXT_PUBLIC_FRONTEND_URL=$NEXT_PUBLIC_FRONTEND_URL
COPY backend/ ./
# Only so modules that read DATABASE_URL at import time can load during the
# build; nothing connects to it. The real value is supplied at runtime.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3001 \
    HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /repo/backend/.next/standalone ./
COPY --from=build --chown=node:node /repo/backend/.next/static ./.next/static
# Logo embedded in verification emails (read from disk at runtime).
COPY --from=build --chown=node:node /repo/backend/src/assets ./src/assets
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
