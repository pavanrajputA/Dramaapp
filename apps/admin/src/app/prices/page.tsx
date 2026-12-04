import { COIN_PACKS, ECONOMY, VIP_PLANS } from '@drama/shared';
import { Card, PageTitle, td, th } from '@/components/ui';

// Read-only for now: values come from the shared catalog. Editing lands with the backend
// (store prices themselves are set in App Store Connect / Play Console / Stripe).
export default function PricesPage() {
  const economy: [string, string][] = [
    ['Welcome bonus', `${ECONOMY.welcomeBonus} coins`],
    ['Daily check-in (days 1–7)', ECONOMY.checkInRewards.map((c) => `+${c}`).join(' · ')],
    ['Rewarded ad', `+${ECONOMY.adReward} coins`],
    ['Ads per user per day', String(ECONOMY.adsPerDay)],
    ['Notifications task', `+${ECONOMY.notificationsReward} coins`],
    ['Follow a series task', `+${ECONOMY.followReward} coins`],
    [`“Unlock next ${ECONOMY.bundleSize}” discount`, `${Math.round(ECONOMY.bundleDiscount * 100)}%`],
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageTitle>Prices &amp; packs</PageTitle>
      <p className="w-fit rounded-[10px] bg-[#FFF1D6] px-3 py-2 text-sm font-semibold text-[#7A4A00]">Read-only for now – editing comes later.</p>
      <p className="max-w-3xl text-sm text-muted-2">
        Store prices are set in App Store Connect, Google Play Console and Stripe. This page shows which product IDs the app sells and the free-coin rules.
      </p>

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))]">
        <Card title="Coin packs">
          <table className="w-full border-collapse text-[15px]">
            <caption className="sr-only">Coin packs</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Coins</th>
                <th scope="col" className={th}>Price</th>
                <th scope="col" className={th}>Product ID</th>
              </tr>
            </thead>
            <tbody>
              {COIN_PACKS.map((p) => (
                <tr key={p.id}>
                  <td className={`${td} font-bold`}>{p.coins.toLocaleString('en-IN')}</td>
                  <td className={`${td} text-muted-2`}>[₹ price]</td>
                  <td className={`${td} font-mono text-[13px] text-muted-2`}>{p.productId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="VIP subscriptions">
          <table className="w-full border-collapse text-[15px]">
            <caption className="sr-only">VIP plans</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Plan</th>
                <th scope="col" className={th}>Price</th>
                <th scope="col" className={th}>Product ID</th>
              </tr>
            </thead>
            <tbody>
              {VIP_PLANS.map((v) => (
                <tr key={v.id}>
                  <td className={`${td} font-bold`}>{v.period === 'week' ? 'Weekly VIP' : 'Monthly VIP'}</td>
                  <td className={`${td} text-muted-2`}>[₹ price] / {v.period}</td>
                  <td className={`${td} font-mono text-[13px] text-muted-2`}>{v.productId}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm text-muted">VIP unlocks every episode and removes ads. Refunds remove VIP automatically.</p>
        </Card>
      </div>

      <Card title="Free coins & rules">
        <dl className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          {economy.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-page p-3.5">
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="text-[15px] font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted">Ad rewards are only granted by the ad network's signed server callback.</p>
      </Card>
    </div>
  );
}
