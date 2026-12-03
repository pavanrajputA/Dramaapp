import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, Button, CoinDot, T } from '@/components/ui';
import { COIN_PACKS, SERIES, VIP_PLANS } from '@/data/mock';
import type { VipPlan } from '@/data/types';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/** Brief #6: coin packs + VIP via RevenueCat (mocked), with Restore. */
export default function StoreScreen() {
  const params = useLocalSearchParams<{ id?: string; ep?: string; pick?: string }>();
  const { t, wallet, setWallet } = useApp();
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<string>(params.pick ?? 'coins_300');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const rate = (params.id ? api.getSeriesSync(params.id) : SERIES[0])?.coinPrice ?? 60;

  const isVip = picked.startsWith('vip_');
  const pack = COIN_PACKS.find((p) => p.id === picked);
  const cta = picked === 'vip_weekly' ? t.store.startW : picked === 'vip_monthly' ? t.store.startM : t.store.buy((pack?.coins ?? 0).toLocaleString('en-IN'));

  const buy = async () => {
    setBusy('buy');
    try {
      const next = { ...(params.id ? { id: params.id, ep: params.ep } : {}) };
      if (isVip) {
        setWallet(await api.purchaseVip(picked as VipPlan['id']));
        router.replace({ pathname: '/success', params: { ...next, vip: '1' } });
      } else {
        const r = await api.purchaseCoins(picked);
        setWallet(r.wallet);
        router.replace({ pathname: '/success', params: { ...next, added: String(r.added) } });
      }
    } catch {
      Alert.alert(t.common.error);
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    setBusy('restore');
    setWallet(await api.restorePurchases());
    setBusy(null);
    Alert.alert(t.store.restored);
  };

  const ring = (on: boolean) => (on ? { borderWidth: 2, borderColor: colors.cta } : { borderWidth: 1, borderColor: colors.line });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton bg={colors.surface} />
          <T v="h2" accessibilityRole="header">{t.store.title}</T>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 18, backgroundColor: colors.surface }}>
          <View>
            <T v="small" color={colors.muted}>{t.store.balance}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CoinDot size={26} />
              <T v="h2" style={{ fontFamily: 'Mukta_700Bold', fontSize: 26 }}>{(wallet?.balance ?? 0).toLocaleString('en-IN')}</T>
            </View>
          </View>
          <T v="small" color={colors.muted} style={{ textAlign: 'right' }}>{t.store.rate(rate)}</T>
        </View>

        <T v="title" accessibilityRole="header">{t.store.vipHead}</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {VIP_PLANS.map((v) => (
            <Pressable
              key={v.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: picked === v.id }}
              onPress={() => setPicked(v.id)}
              style={[{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: colors.surface, gap: 2 }, ring(picked === v.id)]}
            >
              <T v="bodyBold">{v.period === 'week' ? t.paywall.weekly : t.paywall.monthly}</T>
              <T v="small" color={colors.muted}>{v.period === 'week' ? t.common.perWeek : t.common.perMonth}</T>
            </Pressable>
          ))}
        </View>

        <T v="title" accessibilityRole="header" style={{ marginTop: 4 }}>{t.store.packs}</T>
        <View style={{ gap: 8 }}>
          {COIN_PACKS.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: picked === p.id }}
              onPress={() => setPicked(p.id)}
              style={[{ minHeight: 52, paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, ring(picked === p.id)]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <CoinDot />
                <T v="title">{p.coins.toLocaleString('en-IN')} {t.common.coins}</T>
              </View>
              <T v="bodyBold" color={colors.muted} style={{ fontSize: 16, fontFamily: 'Mukta_600SemiBold' }}>{t.common.price}</T>
            </Pressable>
          ))}
        </View>

        <Button label={busy === 'buy' ? t.store.processing : cta} loading={busy === 'buy'} onPress={buy} style={{ marginTop: 8 }} />
        <Button kind="ghost" height={44} label={t.store.restore} loading={busy === 'restore'} onPress={restore} />
        <T v="tiny" color={colors.faint} center>{t.store.legal}</T>
      </ScrollView>
    </View>
  );
}
