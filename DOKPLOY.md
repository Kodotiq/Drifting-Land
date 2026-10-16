# Deploy Drifting Land with Dokploy

This setup matches the **Docker Compose** application shown in the screenshot. It builds the repository's Dockerfile, runs Next.js on container port **3000**, and stores SQLite in a persistent Docker named volume. Deploy **one app container on one server** with this SQLite configuration.

## 1. Repository and Compose settings

Push this project, including `Dockerfile`, `docker-compose.yml`, `package-lock.json`, and `prisma/migrations/`, to your repository. Do not push `.env` or your local database.

In Dokploy, create a **Docker Compose** service for Drifting Land, then configure:

| Setting | Value |
| --- | --- |
| Provider | Your GitHub/Git provider |
| Repository | The repository containing this project |
| Branch | The branch containing these deployment files |
| Compose Path | `./docker-compose.yml` |
| Deployment mode | Docker Compose, not Docker Stack |

The Dockerfile is in the repository root. No custom build or run command is needed. The Compose service is named **`app`**. Docker Stack does not support building this Dockerfile with `build:`.

## 2. Environment

Paste `.env.dokploy.example` into **Environment**, then replace all placeholders:

```dotenv
AUTH_SECRET=YOUR_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
AUTH_URL=https://racing.your-domain.com
SEED_ADMIN_PHONE=YOUR_ADMIN_PHONE_NUMBER
SEED_ADMIN_PASSWORD=YOUR_OWN_STRONG_PASSWORD_AT_LEAST_12_CHARACTERS
```

Generate the secret locally with `openssl rand -hex 32`. Use a phone containing 9–15 digits, optionally prefixed with `+`. Set a new administrator password; the local demo credentials are not included in the image or database volume. Keep `AUTH_SECRET` stable across redeployments so existing sessions remain valid.

`AUTH_URL` must match the public URL in the Domains tab, including `https://`. The Compose file explicitly passes the environment variables into the container; Dokploy's Environment tab alone does not inject them automatically.

`DATABASE_URL=file:/data/drifting-land.db`, `PORT=3000`, and `AUTH_TRUST_HOST=true` are already configured by Compose. You do not need a separate database service.

On the first deployment, set both administrator variables. Startup creates the administrator only if that phone is absent. It does not reset an existing account's password or promote an existing customer account. After confirming administrator sign-in, remove **both** `SEED_ADMIN_PHONE` and `SEED_ADMIN_PASSWORD` from Environment and redeploy. The administrator remains in the database. Never change only one of the two values; startup rejects an incomplete pair.

## 3. Domain and deployment

In **Domains**, add your domain with:

| Setting | Value |
| --- | --- |
| Service | `app` |
| Container port | `3000` |
| Path | `/` |
| HTTPS | Enabled with your certificate/Let's Encrypt |

Point your domain's DNS at the Dokploy server. Dokploy injects the proxy routing labels and network configuration, so the Compose file deliberately has no hardcoded domain labels or public host-port mapping. Set the domain **before** deploying, then use **Preview Compose** to inspect the generated configuration.

Click **Deploy**. Startup validates settings, applies committed Prisma migrations, initializes the fleet and optional administrator, then starts the web server as an unprivileged user. The health check calls `/api/health` and verifies database connectivity. If startup fails, check **Logs** for the validation/migration message. The application will not start after a failed migration.

Verify the homepage, `/login`, administrator access at `/admin/dashboard`, and `/api/health`. This deployment creates a **new database**; local development accounts, tickets and events are not copied.

## 4. Persistent storage and backups

The Compose named volume **`drifting_land_data`** is mounted at `/data`; Docker normally prefixes its actual name with the Compose project name. Rebuilding/replacing the container with the same Compose project preserves the volume and its data. Do not delete that volume, run `docker compose down -v`, or change the Compose project identity unless you intend to replace/restore the data.

Use Dokploy **Volume Backups** for this named volume. For a consistent raw SQLite backup, stop the app while taking the volume snapshot, or use SQLite's online backup API. Test restoration before relying on a backup. On a new server, restore the volume before starting the app.

Future schema changes should include a new committed Prisma migration; startup uses `prisma migrate deploy`, not `db push` or a database reset. Back up before schema upgrades. The initial migration targets an empty database. If importing an existing database created with `db push`, verify its schema and baseline the initial migration before `migrate deploy`:

```sh
node node_modules/prisma/build/index.js migrate resolve --applied 20261016000000_initial
```

Run that only against a verified matching schema and backup; fresh deployments do not need it. Changing `DATABASE_URL` to PostgreSQL alone will not work: the current Prisma schema and migrations use SQLite.

## Local Docker check (optional)

With Docker running, copy `.env.dokploy.example` to `.env.dokploy`, replace its placeholders, and set `AUTH_URL=http://localhost:3001` for a local test:

```sh
docker compose --env-file .env.dokploy config --quiet
docker compose --env-file .env.dokploy up -d --build
```

The production Compose file does not publish a host port because Dokploy supplies the proxy. For a quick local check, run this **on the Docker host** to start another container from the built image with the same database volume and a local-only port:

```sh
docker compose --env-file .env.dokploy stop app
docker compose --env-file .env.dokploy run --rm -p 127.0.0.1:3001:3000 app
```

Open http://localhost:3001. Stop this test container before starting the normal app service again. Keep one app instance per SQLite volume.

## References

- [Dokploy Compose configuration, environment and volumes](https://docs.dokploy.com/docs/core/docker-compose)
- [Dokploy Compose domains](https://docs.dokploy.com/docs/core/docker-compose/domains)

## Managing the arena after deployment

Sign in at `/login` with your administrator account. Admins land on `/admin/dashboard`. Use **Event manager** to create events and notify customers, **Race packages** to create/edit prices and durations or hide a package, and **Hours & schedule** to configure each weekday plus special dates and closures. The race desk has **Book for a customer** with phone lookup and printable tickets; customers do not need website accounts. Settings survive redeployments. This update includes an additive configuration migration and backfills existing tickets. The container applies it automatically on the next deployment.

## Phone-only requests and income update

The next deploy automatically applies `20261016020000_pending_phone_bookings`. Existing booking statuses are preserved and old bookings are not assumed paid. There are no new environment variables.

Public requests no longer require login. Staff approve/decline requests from **Awaiting approval**, or create confirmed desk bookings directly. Session availability separates free spots, unconfirmed spots and waiting drivers. Use **Record payment** (or the desk booking’s cash-collected checkbox) for cash actually received. Daily/weekly/monthly income uses payment timestamps in Tripoli time, and subtracts cash refunds when returned. Only administrators can record refunds.

For a customer’s full phone-linked history, verify that they own the phone, then generate a one-time code in **Customer history access**. They sign in through `/login` → **Phone history**. Codes work once, expire after 10 minutes and lock after five wrong attempts. Staff deliver the code for now; no SMS service is required. Keep `AUTH_SECRET` stable across deployments. Staff continue to sign in with passwords.
