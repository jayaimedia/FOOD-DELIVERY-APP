# API
FROM node:22-slim AS api
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY apps/backend/package.json apps/backend/package-lock.json ./
RUN npm ci
COPY apps/backend/tsconfig.json ./
COPY apps/backend/prisma ./prisma
COPY apps/backend/src ./src
RUN npx prisma generate && npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]

# Web and admin builds
FROM node:22-slim AS sites
WORKDIR /web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web ./
RUN VITE_API_URL=/api/v1 npm run build
WORKDIR /admin
COPY apps/admin/package.json apps/admin/package-lock.json ./
RUN npm ci
COPY apps/admin ./
RUN VITE_API_URL=/api/v1 npm run build
# The same admin screens again, to be served at oorilo.in/admin/ for the one-app sign-in
RUN VITE_API_URL=/api/v1 npm run build -- --base=/admin/ --outDir dist-app

# HTTPS, static files and the /api proxy
FROM caddy:2-alpine AS proxy
COPY infrastructure/Caddyfile /etc/caddy/Caddyfile
COPY --from=sites /web/dist /srv/web
COPY --from=sites /admin/dist /srv/admin
COPY --from=sites /admin/dist-app /srv/admin-app
