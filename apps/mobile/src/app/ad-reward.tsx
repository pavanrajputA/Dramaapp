import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Button, T } from '@/components/ui';
import { ECONOMY } from '@/data/mock';
import { goToEpisode } from '@/navigation';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

type Status = 'waiting' | 'done' | 'limit' | 'error';

/**
 * Rewarded ad result. The ad SDK plays the ad; the reward is only granted after
 * the ad network's signed server callback, so we show a "confirming" state.
 * With ?id&ep the reward unlocks that episode, otherwise it gives coins.
 */
export default function AdRewardScreen() {
  const { id, ep } = useLocalSearchParams<{ id?: string; ep?: string }>();
  const { t, wallet, setWallet } = useApp();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<Status>('waiting');
  const series = id ? api.getSeriesSync(id) : undefined;
  const n = Number(ep ?? 0);

  useEffect(() => {
    // TODO(ads): show AppLovin/AdMob rewarded ad, then poll the server for the callback.
    api
      .confirmAdReward(series && n ? { series, n } : undefined)
      .then((w) => {
        setWallet(w);
        setStatus('done');
      })
      .catch((e) => setStatus(e instanceof api.ApiError && e.code === 'AD_LIMIT' ? 'limit' : 'error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unlockMode = !!series && !!n;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingBottom: insets.bottom + 20 }}>
      <View style={{ height: 300, backgroundColor: '#2A2433', alignItems: 'center', justifyContent: 'center', paddingTop: insets.top }}>
        <View style={{ position: 'absolute', top: insets.top + 12, left: 16, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, backgroundColor: colors.scrim }}>
          <T v="tiny" style={{ fontFamily: 'Mukta_700Bold' }}>{t.ad.tag}</T>
        </View>
        <T v="small" color={colors.muted}>{t.ad.area}</T>
      </View>

      <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
        {status === 'waiting' && (
          <>
            <ActivityIndicator size="large" color={colors.coin} />
            <T v="h2" center>{t.ad.wait}</T>
            <T v="body" center color={colors.muted}>{unlockMode ? t.ad.waitSub : t.ad.waitCoins}</T>
          </>
        )}
        {status === 'done' && (
          <>
            <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={40} color={colors.success} strokeWidth={3} />
            </View>
            <T v="h2" center>{unlockMode ? t.ad.done(n) : t.ad.doneCoins(ECONOMY.adReward)}</T>
            <T v="body" center color={colors.muted}>{t.ad.doneSub}</T>
          </>
        )}
        {(status === 'limit' || status === 'error') && (
          <>
            <Icon name="warning" size={40} color={colors.coin} />
            <T v="h2" center>{status === 'limit' ? t.ad.limit : t.common.error}</T>
            {status === 'limit' && <T v="body" center color={colors.muted}>{t.ad.limitSub}</T>}
          </>
        )}
      </View>

      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {unlockMode && (
          <Button label={t.ad.play(n)} disabled={status !== 'done'} onPress={() => goToEpisode(series!.id, n)} />
        )}
        <Button kind={unlockMode ? 'secondary' : 'primary'} label={t.ad.back} onPress={() => router.back()} disabled={status === 'waiting'} />
        <T v="tiny" center color={colors.faint}>{t.ad.cap(wallet?.adsToday ?? 0, ECONOMY.adsPerDay)}</T>
      </View>
    </View>
  );
}
