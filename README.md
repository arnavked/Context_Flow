# ContextFlow

## Run the full stack with Docker

Requirements: Docker Desktop with the Docker Compose plugin.

1. Copy `.env.docker.example` to `.env.docker`.
2. Set `POSTGRES_PASSWORD` to a strong password made from URL-safe characters (`A-Z`, `a-z`, `0-9`, `_`, `-`). This value is interpolated into the local PostgreSQL URLs.
3. Optionally set `GEMINI_API_KEY` and `GEMINI_MODEL` to enable meeting recap generation. Keep these values in `.env.docker`; never put them in frontend variables.
4. Start the stack from the project root:

   ```powershell
   docker compose --env-file .env.docker up --build
   ```

5. Open `http://localhost:8080` (or the port set by `APP_PORT`).

Compose starts PostgreSQL 16 with pgvector, waits for its health check, runs the checked-in Prisma migration, then starts the API and Nginx-served frontend. PostgreSQL data and application log files use named Docker volumes. Stop with `docker compose --env-file .env.docker down`; add `-v` only if you intentionally want to delete the local database and log volumes.

For a hosted deployment, set `FRONTEND_URL` to the exact public origin and provide strong deployment secrets through the host's secret manager. The current Compose database is intended as a self-contained deployment baseline; it does not configure TLS termination, backups, authentication, or a managed production database.

The Docker stack applies the initial migration on backend startup. The SQL migration creates the tables represented by the current Prisma schema and enables the pgvector extension. No existing Supabase database is changed by this local Compose setup.
