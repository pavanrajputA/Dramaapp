import { ECONOMY, SERIES } from '@/data/mock';
import * as api from '../mockServer';

// The mock API simulates network latency with setTimeout; fake timers keep tests fast.
jest.useFakeTimers();
const run = async <T,>(p: Promise<T>) => {
  await jest.runAllTimersAsync();
  return p;
};
/** Attach the rejection check before advancing timers, so the error is not unhandled. */
const rejectsWith = async (p: Promise<unknown>, code: string) => {
  const check = expect(p).rejects.toMatchObject({ code });
  await jest.runAllTimersAsync();
  await check;
};

const series = SERIES[0];

beforeEach(async () => {
  await api.resetAll();
});

describe('wallet & unlocks', () => {
  it('grants the welcome bonus only once', async () => {
    await api.claimWelcome();
    const w = await api.claimWelcome();
    expect(w.balance).toBe(ECONOMY.welcomeBonus);
    const { ledger } = await api.getState();
    expect(ledger.filter((l) => l.reason === 'welcome')).toHaveLength(1);
  });

  it('first 10 episodes are free, 11 is locked', async () => {
    const { wallet } = await api.getState();
    expect(api.isEpisodeOpen(wallet, series, 10)).toBe(true);
    expect(api.isEpisodeOpen(wallet, series, 11)).toBe(false);
  });

  it('refuses to unlock without enough coins', async () => {
    await api.claimWelcome(); // 50 < 60
    await rejectsWith(api.unlockEpisode(series, 11), 'INSUFFICIENT_COINS');
    const { wallet } = await api.getState();
    expect(wallet.balance).toBe(50);
  });

  it('unlocks once and never charges twice for the same episode', async () => {
    await run(api.purchaseCoins('coins_300'));
    await run(api.unlockEpisode(series, 11));
    const w = await run(api.unlockEpisode(series, 11));
    expect(w.balance).toBe(300 - series.coinPrice);
    expect(api.isEpisodeOpen(w, series, 11)).toBe(true);
  });

  it('next-10 bundle costs 540 and opens 10 episodes', async () => {
    expect(api.bundlePrice(series)).toBe(540);
    await run(api.purchaseCoins('coins_600'));
    const w = await run(api.unlockBundle(series, 11));
    expect(w.balance).toBe(60);
    for (let n = 11; n <= 20; n++) expect(api.isEpisodeOpen(w, series, n)).toBe(true);
    expect(api.isEpisodeOpen(w, series, 21)).toBe(false);
  });

  it('ledger sums to the balance (append-only)', async () => {
    await api.claimWelcome();
    await run(api.purchaseCoins('coins_100'));
    await run(api.unlockEpisode(series, 11));
    const { wallet, ledger } = await api.getState();
    expect(ledger.reduce((s, l) => s + l.delta, 0)).toBe(wallet.balance);
  });

  it('VIP opens every episode', async () => {
    const w = await run(api.purchaseVip('vip_monthly'));
    expect(api.isEpisodeOpen(w, series, series.episodeCount)).toBe(true);
    expect(w.vipRenewsAt).toBeGreaterThan(Date.now());
  });
});

describe('free coins', () => {
  it('caps rewarded ads at 10 per day', async () => {
    for (let i = 0; i < ECONOMY.adsPerDay; i++) await run(api.confirmAdReward());
    const { wallet } = await api.getState();
    expect(wallet.balance).toBe(ECONOMY.adsPerDay * ECONOMY.adReward);
    await rejectsWith(api.confirmAdReward(), 'AD_LIMIT');
  });

  it('ad can unlock a specific episode instead of giving coins', async () => {
    const w = await run(api.confirmAdReward({ series, n: 11 }));
    expect(w.balance).toBe(0);
    expect(api.isEpisodeOpen(w, series, 11)).toBe(true);
  });

  it('check-in only once a day', async () => {
    const w = await run(api.checkIn());
    expect(w.balance).toBe(ECONOMY.checkInRewards[0]);
    expect(w.checkInStreak).toBe(1);
    await rejectsWith(api.checkIn(), 'ALREADY_CLAIMED');
  });

  it('one-time tasks pay once', async () => {
    await api.claimTask('notifications');
    await expect(api.claimTask('notifications')).rejects.toMatchObject({ code: 'ALREADY_CLAIMED' });
    const { wallet } = await api.getState();
    expect(wallet.balance).toBe(ECONOMY.notificationsReward);
  });
});

describe('auth', () => {
  it('rejects a short OTP and accepts a 6-digit one', async () => {
    await rejectsWith(api.verifyOtp('+919876543210', '123'), 'BAD_OTP');
    const u = await run(api.verifyOtp('+919876543210', '123456'));
    expect(u.provider).toBe('phone');
  });

  it('delete account wipes coins and unlocks', async () => {
    await run(api.purchaseCoins('coins_300'));
    await run(api.unlockEpisode(series, 11));
    await run(api.deleteAccount());
    const { wallet, user } = await api.getState();
    expect(wallet.balance).toBe(0);
    expect(wallet.unlocked).toHaveLength(0);
    expect(user).toBeNull();
  });
});
