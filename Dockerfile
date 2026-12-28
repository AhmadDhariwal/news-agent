# news-agent
# The version here, in compose.yaml and in docs/decisions.md must stay the same.
FROM n8nio/n8n:3.7.6

USER root
WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# An n8n database that is already migrated and holds the published workflows. It has no secrets.
# Every run starts from a copy. Building it here saves more than a minute in each run.
COPY --chown=node:node scripts/build-n8n-template.js scripts/
COPY --chown=node:node scripts/lib/n8n.js scripts/lib/
COPY --chown=node:node workflows/dist/ workflows/dist/
ENV N8N_TEMPLATE=/app/n8n-template
RUN node scripts/build-n8n-template.js

COPY --chown=node:node . .

ENTRYPOINT ["tini", "--", "node", "scripts/cloud-run.js"]
