#!/bin/bash
# Start or reset the demo site. Asks for the demo password the first time, or with: demo-up.sh password
set -euo pipefail
cd "$(dirname "$0")/.."
ENV=/root/oorilo-demo.env
if [ ! -f "$ENV" ] || [ "${1:-}" = password ]; then
  while true; do
    read -rsp "Choose the demo password (10 or more characters): " first; echo
    read -rsp "Type it again: " second; echo
    if [ "$first" = "$second" ] && [ ${#first} -ge 10 ] && [[ "$first" != *\'* ]]; then break; fi
    echo "Not accepted: both must match, 10 or more characters, without a ' mark."
  done
  umask 077
  printf "PREVIEW_PASSWORD='%s'\nJWT_SECRET=%s\n" "$first" "$(openssl rand -hex 32)" > "$ENV"
fi
docker compose -f infrastructure/docker-compose.demo.yml up -d --build --force-recreate
echo "Demo is starting; give it a minute."
