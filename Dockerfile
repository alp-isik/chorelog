# ChoreLog in one container: the API, which also serves the built app.
# backend/docker-compose.yml runs it with MySQL.

# The first stage only builds the app. Its packages stay out of the image.
FROM node:24-alpine AS app
WORKDIR /app/frontend
# The package files first, so Docker reuses the installed packages when
# only the code changed.
COPY frontend/package*.json ./
RUN npm ci
COPY frontend ./
# A gap in the privacy page stops the image. DRAFT lets it through, for a PC (docker-compose.yml).
ARG DRAFT
RUN test -n "$DRAFT" || node scripts/check-privacy.js
# The same address as APP_URL of the server: the app is built for the path in it. Empty: no path.
ARG APP_URL
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend ./
COPY --from=app /app/frontend/dist /app/frontend/dist

# Run as the image's own user, not root.
USER node

EXPOSE 3000

CMD ["node", "server.js"]
