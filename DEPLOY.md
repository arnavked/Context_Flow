# Deploying ContextFlow

For one Linux server with Docker, and a domain name that points to it.

1. Clone the repository on the server and copy `.env.docker.example` to `.env.docker`.
2. In `.env.docker` set:
   - `POSTGRES_PASSWORD`: long and random (letters, numbers, `_`, `-`).
   - `SIGNUP_CODE`: what teammates need to create an account.
   - `DOMAIN`: for example `work.example.com`.
   - `FRONTEND_URL`: `https://` followed by the same domain.
   - `APP_PORT=127.0.0.1:8080`, so the app is reachable only through HTTPS.
3. Open ports 80 and 443, then start:

   ```sh
   docker compose --env-file .env.docker -f compose.yaml -f compose.https.yaml up -d --build
   ```

4. Open the site and create the first account straight away. **The first account is the admin.**

## Update

```sh
git pull
docker compose --env-file .env.docker -f compose.yaml -f compose.https.yaml up -d --build
```

Database changes are applied when the API starts. Take a backup first.

## Back up and restore

Nothing is backed up automatically. Run this on a schedule and copy the file off the server:

```sh
docker compose --env-file .env.docker exec -T database pg_dump -U contextflow -Fc contextflow > contextflow.dump
```

Restore into the running database (this replaces its contents):

```sh
docker compose --env-file .env.docker exec -T database pg_restore -U contextflow -d contextflow --clean --if-exists < contextflow.dump
```

## Locked out

If no admin can sign in:

```sh
docker compose --env-file .env.docker exec backend npm run reset-password -- someone@example.com
```

## Not covered

Monitoring, alerting, automatic backups and a secrets manager.
