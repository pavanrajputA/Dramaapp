# API (Railway Postgres + Hono)

One server for mobile, web and admin. All money rules run here, inside DB transactions.

## Run locally

```sh
docker run -d --name drama-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=drama -p 54329:5432 postgres:17-alpine
cp apps/api/.env.example apps/api/.env      # then set JWT_SECRET
npm run dev -w @drama/api                   # http://localhost:4000 – migrates on start, seeds when SEED_DEMO=1
```

Tests (real Postgres, database `drama_test`):

```sh
docker exec drama-pg psql -U postgres -c "create database drama_test;"   # once
npm run test -w @drama/api
```

## Deploy on Railway

1. In the project: **+ New → Database → PostgreSQL**.
2. **+ New → GitHub repo → this repo** (third service) → Variables:
   - `APP=api`
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}` (reference variable)
   - `JWT_SECRET=` long random string (32+ chars)
   - `SEED_DEMO=1` (loads the 8 demo series once)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - Demo only, remove before launch: `OTP_DEV_CODE=123456`, `ALLOW_DEV_PURCHASES=1`, `ALLOW_DEV_ADS=1`
3. Settings → Networking → Generate Domain. Health check: `/health`.

Migrations in `migrations/*.sql` run automatically on every start (each file once).

## Endpoints (v1)

| | Route | Notes |
|---|---|---|
| Auth | `POST /v1/auth/guest` | first launch: guest + 50 welcome coins (once) |
| | `POST /v1/auth/otp/send`, `/verify` | phone OTP; with a guest token the guest is upgraded / merged |
| Catalog | `GET /v1/catalog`, `GET /v1/series/:id` | `videoUrl` only for episodes the viewer may watch |
| Me | `GET/PATCH/DELETE /v1/me` | wallet = balance (sum of ledger), VIP, unlocks, ads today, check-in, progress |
| | `POST /v1/me/unlock`, `/unlock/bundle` | one transaction, row lock, unique per episode |
| | `POST /v1/me/checkin`, `/tasks/:task`, `/follow/:seriesId`, `PUT /progress` | |
| | `POST /v1/me/dev/purchase`, `/dev/ad` | **demo only**, until RevenueCat / Stripe / ad network are connected |
| Admin | `POST /v1/admin/login` | single account from env for now |
| | `GET /v1/admin/series`, `PUT /series/:id`, `GET /users?q=`, `GET /users/:id`, `POST /users/:id/adjust`, `GET /audit` | every change is audited |

## Money rules enforced by the database

- `coin_ledger` is append-only (trigger blocks UPDATE/DELETE); balance = `SUM(delta)`.
- `unlocks` primary key (user, episode) → an episode is never paid for twice.
- Store / Stripe transaction ids and the welcome bonus can be credited only once (unique index).
- Ad callback ids are unique → replayed callbacks are ignored; max 10 per IST day.

## Still to do

SMS provider for OTP (MSG91/Twilio + DLT), Apple/Google sign-in, RevenueCat + Stripe webhooks, ad-network S2S signature check, Mux upload + signed playback, admin users with 2FA.
