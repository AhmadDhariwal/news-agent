# The version here, in compose.yaml and in docs/decisions.md must stay the same.
FROM n8nio/n8n:3.7.6

USER root
WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
# An empty n8n database with all migrations applied. Every run starts from a copy, which saves about 30 seconds.
ENV N8N_TEMPLATE=/app/n8n-template
RUN mkdir "$N8N_TEMPLATE" \
  && N8N_USER_FOLDER="$N8N_TEMPLATE" N8N_ENV_FEAT_ENCRYPTION_KEY_ROTATION=false N8N_DIAGNOSTICS_ENABLED=false n8n list:workflow \
  && rm -f "$N8N_TEMPLATE/.n8n/config"
COPY --chown=node:node . .

ENTRYPOINT ["tini", "--", "node", "scripts/cloud-run.js"]
