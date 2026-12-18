# Deploying the OORILO pilot

One Linux server runs everything: the API, the web app, the admin app and HTTPS.

## You need
- A Linux server with Docker and the Compose plugin (2 GB RAM is enough to start)
- A domain, with DNS **A records** for `yourdomain` and `admin.yourdomain` pointing to the server
- Ports 80 and 443 open

## First deployment
1. Copy the project to the server. Do not copy `node_modules`, `.env` files or `dev.db`.
2. In the project folder, create the settings file and fill in both values:
   ```sh
   cp infrastructure/.env.production.example infrastructure/.env.production
   ```
3. Build and start:
   ```sh
   docker compose -f infrastructure/docker-compose.prod.yml --env-file infrastructure/.env.production up -d --build
   ```
4. Create your admin account (type the password when asked; it is not saved in shell history):
   ```sh
   read -rp "Admin email: " ADMIN_EMAIL; read -rsp "Admin password (12+ characters): " ADMIN_PASSWORD; echo
   export ADMIN_EMAIL ADMIN_PASSWORD
   docker compose -f infrastructure/docker-compose.prod.yml --env-file infrastructure/.env.production exec -e ADMIN_EMAIL -e ADMIN_PASSWORD api node dist/scripts/create-admin.js
   unset ADMIN_PASSWORD
   ```

The production database starts **empty**, so none of the test accounts or sample stores exist on it.

## Onboarding during the pilot
No codes are emailed or texted yet. After someone signs up:
1. Admin app > **Users** > **Activate**. For riders, also enter vehicle details and **Approve rider**.
2. A partner sets up their store, then you approve it under **Stores**.
3. The person signs out and signs in again.

Confirm each person is who they say they are before activating them.

## Backup
```sh
docker compose -f infrastructure/docker-compose.prod.yml --env-file infrastructure/.env.production stop api
docker compose -f infrastructure/docker-compose.prod.yml --env-file infrastructure/.env.production cp api:/data ./backup-$(date +%F)
docker compose -f infrastructure/docker-compose.prod.yml --env-file infrastructure/.env.production start api
```
Do this daily and before every update. **Never** run `docker compose down -v`: it deletes the database.

## Update
Back up, copy the new code, then run step 3 again.

### Nightly backup (installed on the server)

`/root/backup-oorilo.sh` (the reviewed copy is `infrastructure/backup-oorilo.sh`) runs from `/etc/cron.d/oorilo-backup`
at 20:30 UTC (2:00 am India time) and logs to `/var/log/oorilo-backup.log`. Each run:
- writes a consistent copy of the database (`VACUUM INTO`), checks it with `PRAGMA integrity_check`, and only then keeps it;
- saves it as `/root/backups/nightly/oorilo-DATE-TIME.db` with a `.sha256` file (check with `sha256sum -c`);
- copies the settings files beside the database (`push.json`, `payment.json`, `google.json`, `brand.json`, `enquiries.json`,
  whichever exist) and the server's `env.production` into `/root/backups/state/DATE-TIME-MODE/` (folder mode 700);
- keeps nightly copies for 14 days and the state folders for 14 days; copies new uploaded photos to `/root/backups/photos`.

**Before a deploy run `/root/backup-oorilo.sh predeploy`.** Those copies go to `/root/backups/predeploy` (newest 10), so
deploys never push out the nightly copies. Run with no word it is the nightly backup.

The copies are on the same server, so also download one now and then (`pull-backup.ps1`, below).

To restore, stop the API, copy the chosen file over `/data/oorilo.db` in the `api` container, remove any
`/data/oorilo.db-journal`, `-wal` and `-shm` files, then start the API again. Take a fresh backup first.

## Demo site (demo.<domain>)
Sample data only, in its own container with no volume; the live database is not used.
1. Add a DNS A record `demo` pointing to the server.
2. On the server: `/opt/oorilo/infrastructure/demo-up.sh` (asks for the demo password the first time).

Run it again to reset the data or after `git pull`. `demo-up.sh password` changes the password. Stop it with
`docker compose -f infrastructure/docker-compose.demo.yml down`.

Sign-ins (all use the demo password): `customer@`, `merchant@`, `grocery@`, `driver@`, `admin@quickcart.local`,
and `customer2@`, `store1@`, `rider2@`, `admin2@demo.local`. Customer and partner and rider use `demo.<domain>`,
the admin uses `demo.<domain>/admin/`.

## Copy of the backup on your computer
From the project folder: `.\infrastructure\pull-backup.ps1 -Server root@SERVER_IP` (saves to `OORILO-backups` in your
user folder). The files hold customers' details; keep them private.
