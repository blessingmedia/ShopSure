FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
RUN npm ci --omit=dev --workspace @shopsure/api --no-audit --no-fund

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=dependencies --chown=node:node /app/ /app/
COPY --chown=node:node apps/api/src apps/api/src
COPY --chown=node:node packages/core/package.json packages/core/package.json
COPY --chown=node:node packages/core/domain/exchange-rate.js packages/core/domain/exchange-rate.js
COPY --chown=node:node packages/core/domain/zimbabwe-id.js packages/core/domain/zimbabwe-id.js
COPY --chown=node:node packages/core/studio/domain.js packages/core/studio/domain.js
COPY --chown=node:node apps/api/migrations apps/api/migrations
COPY --chown=node:node apps/api/tools/purge-expired-retailer-evidence.js apps/api/tools/purge-expired-retailer-evidence.sql apps/api/tools/
RUN apt-get update \
  && apt-get install -y --no-install-recommends poppler-utils \
  && rm -rf /var/lib/apt/lists/*
RUN install -d -o node -g node -m 0750 /app/data/uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/health/live').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node","apps/api/src/server.js"]
