#!/bin/bash
# Backup of the OORILO database and the files that sit beside it. Runs on the server.
#   /root/backup-oorilo.sh              nightly (cron). Keeps 14 days.
#   /root/backup-oorilo.sh predeploy    before a deploy. Kept apart, newest 10.
# The server copy is /root/backup-oorilo.sh; this file is the reviewed version of it.
set -euo pipefail
umask 077
MODE="${1:-nightly}"
case "$MODE" in nightly|predeploy) ;; *) echo "usage: $0 [nightly|predeploy]" >&2; exit 2;; esac

cd /opt/oorilo
C="docker compose -f infrastructure/docker-compose.prod.yml --env-file infrastructure/.env.production"
ROOT=/root/backups
DIR="$ROOT/$MODE"
STAMP="$(date +%F-%H%M)"
OUT="$DIR/oorilo-$STAMP.db"
mkdir -p "$DIR" "$ROOT/state"

# 1. VACUUM INTO writes a consistent single-file copy while the app keeps running.
$C exec -T api sh -c "rm -f /data/.backup.db"
$C exec -T api node --input-type=commonjs -e "const{PrismaClient}=require(\"@prisma/client\");const p=new PrismaClient();p.\$executeRawUnsafe(\"VACUUM INTO \x27/data/.backup.db\x27\").then(()=>p.\$disconnect()).catch(e=>{console.error(e.message);process.exit(1)})"

# 2. Check the copy (not the live file) before it is kept. Anything but "ok" stops here and nothing is rotated.
RESULT="$($C exec -T api node --input-type=commonjs -e "const{PrismaClient}=require(\"@prisma/client\");const p=new PrismaClient({datasourceUrl:\"file:/data/.backup.db\"});p.\$queryRawUnsafe(\"PRAGMA integrity_check\").then(r=>{console.log(r.map(x=>x.integrity_check).join(\",\"));return p.\$disconnect()}).catch(e=>{console.error(e.message);process.exit(1)})")"
if [ "$RESULT" != "ok" ]; then
  $C exec -T api rm -f /data/.backup.db
  echo "$(date -Is) FAILED integrity check: $RESULT" >&2
  exit 1
fi

# 3. Copy out under a temporary name, then rename, so a half-written file never looks like a backup.
$C cp api:/data/.backup.db "$OUT.part" >/dev/null
$C exec -T api rm -f /data/.backup.db
test -s "$OUT.part"
chmod 600 "$OUT.part"
mv "$OUT.part" "$OUT"
( cd "$DIR" && sha256sum "oorilo-$STAMP.db" > "oorilo-$STAMP.db.sha256" && sha256sum -c "oorilo-$STAMP.db.sha256" >/dev/null )

# 4. Settings and messages that live beside the database, and the server's own environment file.
STATE="$ROOT/state/$STAMP-$MODE"
mkdir -p "$STATE"
for f in push.json payment.json google.json brand.json enquiries.json; do
  if $C exec -T api test -f "/data/$f"; then $C cp "api:/data/$f" "$STATE/$f" >/dev/null 2>&1; fi
done
cp infrastructure/.env.production "$STATE/env.production"
chmod -R go-rwx "$STATE"
# The pull script on the owner's computer still fetches this one by name.
if [ -f "$STATE/enquiries.json" ]; then cp "$STATE/enquiries.json" "$ROOT/enquiries.json"; chmod 600 "$ROOT/enquiries.json"; fi

# 5. Retention. Nightly: by age (14 days). Pre-deploy: newest 10. State: 14 days.
if [ "$MODE" = nightly ]; then
  find "$DIR" -maxdepth 1 -name 'oorilo-*.db*' -mtime +14 -delete
else
  ls -1t "$DIR"/oorilo-*.db 2>/dev/null | tail -n +11 | while read -r old; do rm -f -- "$old" "$old.sha256"; done
fi
find "$ROOT/state" -mindepth 1 -maxdepth 1 -type d -mtime +14 -exec rm -rf -- {} +

# 6. Uploaded photos never change, so copying new ones over the old set is enough.
if $C exec -T api test -d /data/uploads; then mkdir -p "$ROOT/photos"; $C cp api:/data/uploads/. "$ROOT/photos/" >/dev/null 2>&1; fi

echo "$(date -Is) saved $OUT (integrity ok, hash checked, state in $STATE)"
