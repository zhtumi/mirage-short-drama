# Multi-stage production build (Node 24 LTS with built-in node:sqlite, zero native compile!)
FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3840

COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY server ./server

VOLUME ["/app/server/data"]
EXPOSE 3840

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3840/api/health || exit 1

CMD ["node", "server/index.mjs"]
