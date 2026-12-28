# The version here, in compose.yaml and in docs/decisions.md must stay the same.
FROM n8nio/n8n:3.7.6

USER root
WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --chown=node:node . .

ENTRYPOINT ["tini", "--", "node", "scripts/cloud-run.js"]
