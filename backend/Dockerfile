# The ChoreLog API in a container. docker-compose.yml runs it with MySQL.
FROM node:24-alpine

WORKDIR /app

# The package files first, so Docker reuses the installed packages when
# only the code changed.
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Run as the image's own user, not root.
USER node

EXPOSE 3000

CMD ["node", "server.js"]
