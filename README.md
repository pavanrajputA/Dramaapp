# Vertical micro-drama – monorepo

| Folder | What | Stack | Run (from this folder) |
|---|---|---|---|
| `apps/mobile` | iOS + Android app | Expo SDK 58 / React Native, Expo Router | `npm run mobile` |
| `apps/web` | Website (watch, Stripe paywall, sign-in) | Next.js 16, Tailwind 4 | `npm run web` → http://localhost:3000 |
| `apps/admin` | Admin panel (series, Mux uploads, prices, coin ledger) | Next.js 16, Tailwind 4 | `npm run admin` → http://localhost:3001 |
| `packages/shared` | Types, series catalog (mock), money rules, genre labels | TypeScript source | used by all three |

```sh
npm install          # once, from the repo root (npm workspaces)
npm run typecheck    # all apps
npm run test         # mobile tests (money rules + screen flows)
```

## Status

All three apps are **UI with mock data**. Nothing talks to a real backend yet:

- Mobile: `apps/mobile/src/services/api.ts` (mock server in AsyncStorage)
- Web: `apps/web/src/lib/store.ts` (localStorage). The Stripe checkout is a demo dialog.
- Admin: `apps/admin/src/lib/store.ts` (localStorage)

Next step: Supabase (tables, unlock/ledger RPCs, auth), then RevenueCat (mobile), Stripe Checkout + webhooks (web), Mux uploads (admin), ads (mobile).

## Rules

- **One React version** for the whole repo (`overrides` in the root `package.json`). Expo and Next must not pull in a second copy.
- Shared money rules (`isEpisodeOpen`, `bundlePrice`, `ECONOMY`) live in `packages/shared`. Change them there, not per app. The server stays the source of truth.
- `apps/mobile/ios` and `apps/mobile/android` are generated: change `apps/mobile/app.json` and run `npx expo prebuild` in `apps/mobile`.
- Web/admin: Next.js 16 differs from older versions; read `node_modules/next/dist/docs/` before changing routing or caching.
