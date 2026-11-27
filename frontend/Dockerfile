# === AGEIS Frontend Dockerfile ===
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies first for layer caching
COPY package.json package-lock.json* ./
RUN npm ci

# Copy source and build
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_API_URL=http://localhost:8000

RUN npm run build

# Production image
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Create non-root user
RUN addgroup --system --gid 1001 ageis && \
    adduser --system --uid 1001 ageis

# Copy built assets
COPY --from=builder /app/public ./public
COPY --from=builder --chown=ageis:ageis /app/.next/standalone ./
COPY --from=builder --chown=ageis:ageis /app/.next/static ./.next/static

USER ageis

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
