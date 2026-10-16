# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS builder
COPY . .
# Only used to generate Prisma and compile the app; no live database or
# production credentials are needed while building the image.
RUN DATABASE_URL=file:/tmp/build.db npm run build

FROM base AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3008 \
    DATABASE_URL=file:/data/drifting-land.db \
    AUTH_TRUST_HOST=true

# Keep the locked Prisma CLI and tsx available for migrations and the existing
# idempotent seed script. The server itself uses Next.js standalone output.
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/lib/catalog.ts ./lib/catalog.ts
COPY --from=builder --chown=node:node /app/scripts/docker-start.mjs ./scripts/docker-start.mjs
RUN mkdir -p /data /app/.next/cache && chown -R node:node /data /app/.next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health', {signal: AbortSignal.timeout(4000)}).then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "scripts/docker-start.mjs"]
