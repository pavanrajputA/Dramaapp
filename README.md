# Vertical micro-drama – monorepo

| Folder | What | Stack | Run (from this folder) |
|---|---|---|---|
| `apps/mobile` | iOS + Android app | Expo SDK 58 / React Native, Expo Router | `npm run mobile` |
| `apps/web` | Website (watch, Stripe paywall, sign-in) | Next.js 16, Tailwind 4 | `npm run web` → http://localhost:3000 |
| `apps/admin` | Admin panel (series, Mux uploads, prices, coin ledger) | Next.js 16, Tailwind 4 | `npm run admin` → http://localhost:3001 |
| `apps/api` | API for all three apps (auth, wallet, unlocks, admin) | Node + Hono, Railway Postgres | `npm run dev -w @drama/api` → http://localhost:4000 |
| `packages/shared` | Types, series catalog (mock), money rules, genre labels | TypeScript source | used by all three |

```sh
npm install          # once, from the repo root (npm workspaces)
npm run typecheck    # all apps
npm run test         # mobile tests (money rules + screen flows)
```

## Status

All three apps talk to the API (`apps/api`, Railway Postgres). Money rules run on the server.

| App | Uses the API for | Still demo / to do |
|---|---|---|
| Mobile | guest + welcome bonus, catalog, episodes (locked = no video URL), unlock / next 10, check-in, ads, tasks, follow, progress, phone OTP + guest merge, delete account | purchases + ads use the API's demo endpoints until RevenueCat / ad network; Apple/Google sign-in "coming soon" |
| Web | same as mobile (except ads) | Stripe checkout is a demo dialog → `/me/dev/purchase` |
| Admin | login, series list/edit/create/publish, users + coin ledger (grant/remove), audit log | Mux + poster upload UI only; prices read-only |

### Run everything locally

```sh
docker start drama-pg                                  # local Postgres (see apps/api/README.md the first time)
npm run dev -w @drama/api                              # http://localhost:4000
echo NEXT_PUBLIC_API_URL=http://localhost:4000 > apps/web/.env.local     # same for apps/admin
npm run web          # :3000      npm run admin      # :3001
cd apps/mobile && EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo start
```

Without those variables every app uses the production API on Railway.

Tests: `npm run test -w @drama/api` (Postgres), `npm run test -w @drama/mobile` (screens, offline mock),
`API_TEST_URL=http://localhost:4000 npx jest api.integration` in apps/mobile (real mobile client vs API).

## Rules

- **One React version** for the whole repo (`overrides` in the root `package.json`). Expo and Next must not pull in a second copy.
- Shared money rules (`isEpisodeOpen`, `bundlePrice`, `ECONOMY`) live in `packages/shared`. Change them there, not per app. The server stays the source of truth.
- `apps/mobile/ios` and `apps/mobile/android` are generated: change `apps/mobile/app.json` and run `npx expo prebuild` in `apps/mobile`.
- Web/admin: Next.js 16 differs from older versions; read `node_modules/next/dist/docs/` before changing routing or caching.
