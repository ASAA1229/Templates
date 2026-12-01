# Production image for the ASAA Templates API and the bundled web server (local production deployment).
# Build context is the repository root:  docker build -f deploy/local-prod/Dockerfile .
FROM node:24.22.3-alpine3.24
RUN apk add --no-cache git openssl
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false
COPY . .
RUN npm install --no-audit --no-fund && npm run build
ENV NODE_ENV=production
# Run as the unprivileged "node" user. Application code stays root-owned (read-only to the process); only the
# generated-output volume and the delivery/scratch directory are writable.
RUN mkdir -p /data/generated /app/.local && chown -R node:node /data /app/.local
ENV HOME=/home/node
USER node
WORKDIR /app/apps/api
EXPOSE 8201
CMD ["node", "dist/server.js"]
