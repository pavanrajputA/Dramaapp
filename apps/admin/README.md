# Admin panel (`@drama/admin`)

Next.js 16 app for the content and support team: publish series, set prices, and grant or remove user coins.

## Run

From the repo root:

```sh
npm run admin          # http://localhost:3001
npm run typecheck -w @drama/admin
npm run build -w @drama/admin
```

## Pages

| Route | What |
|---|---|
| `/` | Series list with status filters (Live / Scheduled / Draft) |
| `/series/[id]`, `/series/new` | Edit details (EN + HI), price, free episodes, schedule (IST), Mux episode status |
| `/users` | Look up a user, see balance, grant or remove coins with a required reason, append-only ledger |
| `/activity` | Log of every admin action; "Reset demo data" |
| `/prices` | Coin packs, VIP plans, free-coin rules (read-only, from `@drama/shared`) |

## What is mock right now

- All data comes from `@drama/shared` (catalog, packs, economy) plus `src/lib/mock.ts` (status, schedule, Mux states, one demo user + ledger).
- Edits are saved in **this browser's localStorage** (`src/lib/store.ts`). Nothing reaches a server.
- No login yet. Poster upload and the Mux drop-zone are UI only.

Later this becomes Supabase (admin auth + roles, `series`, `episodes`, `coin_ledger` as an append-only table, `admin_log`) and Mux direct uploads.
