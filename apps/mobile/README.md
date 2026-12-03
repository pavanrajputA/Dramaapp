# Vertical micro-drama app – mobile (Expo / React Native)

UI for the MVP brief. Every screen works, running on a **mock backend**. The real API comes next.

## Run

```sh
npm install
npx expo start          # press i (iOS simulator) / a (Android), or scan with Expo Go
npx tsc --noEmit        # typecheck
npx jest --no-watchman  # tests: money rules (src/services/__tests__) + tap-through screen flows (src/__tests__/flows)
```

On Profile, the **Reset demo data** row (dev builds only) wipes local state so you can see first launch again.

Dev screen gallery (dev builds only): open `exp://127.0.0.1:8081/--/dev` in the simulator. Query options: `reset=1`, `lang=hi|en`, `large=1|0`, `coins=300`, `go=/store`. Example: `xcrun simctl openurl booted "exp://127.0.0.1:8081/--/dev?reset=1&lang=hi&go=/rewards"`.

## Structure

```
src/app/                 Expo Router screens (file = route)
  (tabs)/index.tsx       For You feed: autoplay Ep 1 on first launch + welcome bonus, trailers
  (tabs)/discover.tsx    search, genres, continue watching, trending, new
  (tabs)/rewards.tsx     7-day check-in, rewarded ad, one-time tasks
  (tabs)/profile.tsx     balance, VIP renewal, EN/हिंदी, text size, links, delete
  series/[id].tsx        series page, episode grid with coin price on locked eps
  player/[id].tsx        back-to-back vertical player (?ep=N), resume, saves every 5 s
  paywall.tsx            bottom sheet: unlock 1 / next 10 (-10%) / ad / VIP / packs
  store.tsx, success.tsx coins & VIP purchase (+ Restore)
  tracking.tsx           iOS ATT explainer (once, before first ad)
  ad-reward.tsx          "confirming reward" state (server callback)
  sign-in.tsx, otp.tsx   Apple / Google / phone OTP, guest merge
  delete-account.tsx
src/services/api.ts      ← THE API SEAM. All backend calls live here (currently mocked)
src/state/AppState.tsx   prefs (language, text size), wallet, user, progress
src/i18n/strings.ts      all English + Hindi copy
src/data/                types + mock catalog (series, episodes, packs, economy numbers)
src/components/          UI kit (text, buttons, coin pill, icons, video surface)
src/theme/               colours / fonts from the design
```

## Wiring the real backend later

Replace the function bodies in `src/services/api.ts` and keep their signatures:

| Function | Real implementation |
|---|---|
| `getFeed`, `getSeriesList`, `getEpisodes`, `searchSeries` | Supabase tables; episode `videoUrl` = signed, short-lived Mux URL |
| `unlockEpisode`, `unlockBundle` | Supabase RPC: a single transaction with a unique (user, episode) key and an append-only ledger |
| `purchaseCoins`, `purchaseVip`, `restorePurchases` | RevenueCat (`react-native-purchases`); coins credited by webhook, unique store txn id |
| `confirmAdReward` | AppLovin/AdMob rewarded ad; app polls until the signed S2S callback has granted the reward |
| `checkIn`, `claimTask`, `claimWelcome` | Supabase RPCs |
| `signIn`, `sendOtp`, `verifyOtp` | Supabase Auth (Apple, Google, phone) + guest-wallet merge |
| `saveProgress`, `deleteAccount` | Supabase |

Native modules still to add (they need a development build, not Expo Go): `react-native-purchases`, the ad SDK, `expo-tracking-transparency`, `expo-apple-authentication`, Google sign-in, `expo-notifications`. Search the code for `TODO(` to find where each one plugs in.

## Placeholders

`[App name]`, `[₹ price]`, posters (solid colours), and demo videos (`USE_DEMO_VIDEO` in `src/data/mock.ts`). The coin numbers are samples: 60 per episode, packs of 100 to 3,000, next 10 = 540.
