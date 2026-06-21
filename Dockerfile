# syntax=docker/dockerfile:1
FROM node:20-alpine

# Create a non-root user to run the service.
RUN addgroup -S app && adduser -S app -G app

WORKDIR /app

# No runtime dependencies, but keep the layer for reproducibility and any
# future additions. Only package manifests are copied first for layer caching.
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund || true

# Copy application source.
COPY bin ./bin
COPY src ./src
COPY README.md LICENSE ./

# Workspace lives on a volume so file data survives container restarts.
ENV NODE_ENV=production \
    WORKSPACE_ROOT=/data/workspace \
    PORT=3000
RUN mkdir -p /data/workspace && chown -R app:app /data /app
VOLUME ["/data"]

USER app
EXPOSE 3000

# Container runs the HTTP server (health endpoint for orchestrators).
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:'+(process.env.PORT||3000)+'/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "src/server.js"]
