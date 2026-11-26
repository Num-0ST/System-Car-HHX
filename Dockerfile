# ระบบดูแลรถบรรทุก — production image
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx next build

FROM node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    TZ=Asia/Vientiane \
    APP_TZ=Asia/Vientiane \
    UPLOAD_DIR=/data/uploads
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY package.json next.config.ts tsconfig.json ./
COPY public ./public
COPY drizzle ./drizzle
COPY scripts ./scripts
COPY src ./src
RUN mkdir -p /data/uploads
EXPOSE 3000
# 1) update database tables  2) first run only: create admin (+ demo data if SEED_DEMO=true)  3) start web
CMD ["sh", "-c", "node scripts/migrate.mjs && npx tsx --conditions=react-server scripts/seed.ts $([ \"$SEED_DEMO\" = \"true\" ] || echo --admin-only) && npx next start -p 3000"]
