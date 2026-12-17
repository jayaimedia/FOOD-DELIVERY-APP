#!/bin/sh
# Builds everything the preview server needs.
set -e
# Git Bash on Windows would otherwise turn /api/v1 into a Windows path.
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."
(cd apps/backend && npm ci --include=dev && npx prisma generate && npm run build)
(cd apps/web && npm ci --include=dev && VITE_API_URL=/api/v1 npm run build)
(cd apps/admin && npm ci --include=dev && VITE_API_URL=/api/v1 npm run build -- --base=/admin/)
