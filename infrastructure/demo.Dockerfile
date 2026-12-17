# Public demo (demo.<domain>): the whole app in one container with sample data, rebuilt on every start.
# It has no volume and never touches the live database.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /demo/apps/backend
COPY apps/backend/package.json apps/backend/package-lock.json ./
RUN npm ci
COPY apps/backend ./
RUN npx prisma generate && npm run build
WORKDIR /demo/apps/web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web ./
RUN VITE_API_URL=/api/v1 npm run build
WORKDIR /demo/apps/admin
COPY apps/admin/package.json apps/admin/package-lock.json ./
RUN npm ci
COPY apps/admin ./
RUN VITE_API_URL=/api/v1 npm run build -- --base=/admin/
COPY preview /demo/preview
WORKDIR /demo
CMD ["node", "preview/server.mjs"]
