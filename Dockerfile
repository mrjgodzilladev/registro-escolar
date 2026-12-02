FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY apps/web/ apps/web/
COPY packages/ packages/
RUN npm run build

FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DB_PATH=/var/lib/registro/registro.sqlite
WORKDIR /app
RUN install -d -m 0700 -o node -g node /var/lib/registro /var/lib/backups
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json ./
COPY apps/api/ apps/api/
COPY packages/ packages/
COPY scripts/ scripts/
COPY --from=build /app/apps/web/dist apps/web/dist
USER node
EXPOSE 3000
CMD ["node","apps/api/server.ts"]
