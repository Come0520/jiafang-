# Build & runtime image for the Node.js server
ARG BASE_IMAGE=node:18-alpine
FROM ${BASE_IMAGE} AS base

WORKDIR /app

# Install dependencies first (cache-friendly)
COPY package.json package-lock.json ./
# Use a faster China mirror for npm to improve reliability in CN regions
ARG NPM_REGISTRY=https://registry.npmmirror.com
RUN npm config set registry ${NPM_REGISTRY} \
  && npm ci

# Copy source
COPY tsconfig.json ./
COPY src ./src
COPY config ./config
COPY prisma_pg ./prisma_pg
COPY public ./public

# Build TypeScript
RUN npm run build

# Runtime stage (use same image for simplicity)
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Optional runtime flags
ENV ENABLE_QUEUE=false

# Entrypoint will handle migrations/generate/seed then start server
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]