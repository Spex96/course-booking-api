# ── Build stage ──────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

# Install build deps for bcrypt native bindings.
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build 2>/dev/null || true

# ── Runtime stage ────────────────────────────────────────────
FROM node:20-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production

# bcrypt needs its native bindings at runtime.
RUN apk add --no-cache python3 make g++ \
    && addgroup -S app && adduser -S app -G app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/src ./src
COPY --from=builder /app/jest.config.js ./jest.config.js
COPY --from=builder /app/tests ./tests

USER app

EXPOSE 3000

# MongoDB connection is provided by docker-compose (service "mongo").
ENV MONGODB_URI=mongodb://mongo:27017/course_booking

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "src/server.js"]
