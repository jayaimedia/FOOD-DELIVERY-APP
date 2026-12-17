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
