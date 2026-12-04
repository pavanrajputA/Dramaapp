# Admin panel (`@drama/admin`)

Next.js 16 app for the content and support team: publish series, set prices, and grant or remove user coins. All data comes from the API (`apps/api`).

## Run

From the repo root (start the API first, see `apps/api/README.md`):

```sh
npm run admin          # http://localhost:3001
npm run typecheck -w @drama/admin
npm run build -w @drama/admin
```

API address: `NEXT_PUBLIC_API_URL` (put it in `apps/admin/.env.local`, e.g. `http://localhost:4000`). If it is not set, the build uses the production API `https://dramaapp-production-9d9d3bce.up.railway.app` – so the Railway admin service needs no extra variable. The value is baked in at build time.

## Login

`/login` posts to `POST /v1/admin/login`. The account is the API's `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars (one admin for now). The 12-hour token is kept in this browser's localStorage; when it expires (any 401) you are sent back to the login page. Every other page requires it.

## Pages – what is real

| Route | Data |
|---|---|
| `/` | Series list from `GET /v1/admin/series` (status filters, episodes ready / total) |
| `/series/new` | Creates a draft via `POST /v1/admin/series`, then opens it |
| `/series/[id]` | Loads `GET /v1/admin/series/:id`; Save draft / Schedule publish / Publish now → `PUT` (status + publish time in IST). Episode videos: choose or drop files → episode number from the file name (ep01.mp4) → upload with progress (`PUT /v1/admin/series/:id/episodes/:n/video`), Play and Delete per episode |
| `/users` | Search `GET /v1/admin/users?q=` (phone or user ID), open a user (`GET /users/:id`), grant/remove coins with a required reason (`POST /users/:id/adjust`) – each change is a new ledger line, never an edit |
| `/activity` | Server audit log `GET /v1/admin/audit` (logins, coin changes, series changes) |
| `/prices` | Coin packs, VIP plans, free-coin rules from `@drama/shared` – **read-only for now** |

## Still to do

- Poster image upload (placeholder colours for now). Videos are stored on the API server's disk until Mux is connected.
- Automatic go-live at the scheduled time (scheduled series stay hidden until "Publish now").
- Editing prices/packs; multiple admin accounts and 2FA.
