import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Button, CoinDot, T } from '@/components/ui';
import { goToEpisode } from '@/navigation';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

export default function SuccessScreen() {
  const { id, ep, added, vip } = useLocalSearchParams<{ id?: string; ep?: string; added?: string; vip?: string }>();
  const { t, wallet, user, setWallet } = useApp();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const series = id ? api.getSeriesSync(id) : undefined;
  const n = Number(ep ?? 0);
  const isVip = vip === '1';

  const primary = async () => {
    if (!series || !n) return router.dismissAll();
    if (isVip || (wallet && api.isEpisodeOpen(wallet, series, n))) return goToEpisode(series.id, n);
    setBusy(true);
    try {
      setWallet(await api.unlockEpisode(series, n));
      goToEpisode(series.id, n);
    } catch {
      Alert.alert(t.paywall.notEnough);
    } finally {
      setBusy(false);
    }
  };

  const primaryLabel = !series || !n ? t.success.keepWatching : isVip ? t.success.play(n) : t.success.unlock(n, series.coinPrice);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: insets.top + 60, paddingBottom: insets.bottom + 20, gap: 16 }}>
      <View style={{ alignSelf: 'center', width: 96, height: 96, borderRadius: 48, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="check" size={48} color={colors.success} strokeWidth={3} />
      </View>
      <T v="h1" center accessibilityRole="header">{isVip ? t.success.vipTitle : t.success.coinsTitle(Number(added ?? 0))}</T>
      <T v="body" center color={colors.muted}>{isVip ? t.success.vipThanks : t.success.thanks}</T>

      {!isVip && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 18, backgroundColor: colors.surface }}>
          <T v="body" color={colors.muted}>{t.success.newBal}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <CoinDot size={26} />
            <T v="h2" style={{ fontFamily: 'Mukta_700Bold' }}>{(wallet?.balance ?? 0).toLocaleString('en-IN')}</T>
          </View>
        </View>
      )}

      <Button icon="play" label={primaryLabel} loading={busy} onPress={primary} style={{ marginTop: 8 }} />
      {!isVip && series && <T v="small" center color={colors.muted}>{t.success.rewatch}</T>}

      {!user && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/sign-in')}
          style={{ marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
        >
          <Icon name="shield" color={colors.coin} />
          <View style={{ flex: 1 }}>
            <T v="bodyBold">{t.success.safe}</T>
            <T v="small" color={colors.muted}>{t.success.safeSub}</T>
          </View>
          <Icon name="chevronRight" size={20} color={colors.muted} />
        </Pressable>
      )}
    </ScrollView>
  );
}
