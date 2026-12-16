# Build context: the repository root (the api uses workspace packages).
#   docker build -f apps/api/Dockerfile -t launchpad-api .
# Targets: `migrate` applies the migrations and exits; the default (`run`) serves the api.
FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/eslint-config/package.json packages/eslint-config/
RUN pnpm install --frozen-lockfile --filter @launchpad/api...
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter @launchpad/api build
RUN pnpm --filter @launchpad/api deploy --prod /out

# Applies the pending migrations to DATABASE_URL and exits. Needs the Prisma CLI, a dev dependency,
# so it comes from the build stage and never ships in the image that serves.
FROM build AS migrate
WORKDIR /repo/apps/api
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]

FROM node:24-alpine AS run
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/api/build ./build
USER node
EXPOSE 3333
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- "http://127.0.0.1:${PORT:-3333}/health" || exit 1
CMD ["node", "build/server.js"]
