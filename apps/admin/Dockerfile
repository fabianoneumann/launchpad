# Build context: the repository root.
#   docker build -f apps/admin/Dockerfile --build-arg VITE_API_URL=https://api.example.com -t launchpad-admin .
# The api address is fixed at build time (Vite inlines it); a new address needs a new build.
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/admin/package.json apps/admin/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/eslint-config/package.json packages/eslint-config/
RUN pnpm install --frozen-lockfile --filter admin...
COPY packages packages
COPY apps/admin apps/admin
ARG VITE_API_URL=http://localhost:3333
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm --filter admin build

FROM nginx:stable-alpine AS run
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
