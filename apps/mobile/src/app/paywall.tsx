import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { CoinDot, IconButton, ScreenState, T } from '@/components/ui';
import { useSeries } from '@/state/useSeries';
import { COIN_PACKS, ECONOMY } from '@/data/mock';
import { goToEpisode } from '@/navigation';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/** Brief #5 + #7 + #8: unlock with coins, next-10 bundle, rewarded ad, VIP, coin packs. */
export default function PaywallSheet() {
  const { id, ep } = useLocalSearchParams<{ id: string; ep: string }>();
  const n = Number(ep);
  const { series, status, retry } = useSeries(id);
  const { t, L, wallet, setWallet, prefs } = useApp();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<'one' | 'ten' | null>(null);

  if (status !== 'ready' || !series) return <ScreenState state={status === 'ready' ? 'loading' : status} onRetry={retry} />;
  if (!wallet) return <ScreenState state="loading" />;
  const price = series.coinPrice;
  const bundle = api.bundlePrice(series);
  const adsLeft = wallet.adsToday < ECONOMY.adsPerDay;

  const close = () => router.back();
  // Close the sheet first, then open the next screen as a normal card.
  // (Pushing on top of a modal makes it a modal too; replacing the modal breaks rendering.)
  const leaveTo = (href: Parameters<typeof router.push>[0]) => {
    router.back();
    router.push(href);
  };
  const toStore = (preselect?: string) =>
    leaveTo({ pathname: '/store', params: { id: series.id, ep: String(n), ...(preselect ? { pick: preselect } : {}) } });

  const unlock = async (kind: 'one' | 'ten') => {
    const cost = kind === 'one' ? price : bundle;
    if (wallet.balance < cost) {
      Alert.alert(t.paywall.notEnough);
      toStore(kind === 'ten' ? 'coins_600' : 'coins_100');
      return;
    }
    setBusy(kind);
    try {
      const w = kind === 'one' ? await api.unlockEpisode(series, n) : await api.unlockBundle(series, n);
      setWallet(w);
      goToEpisode(series.id, n);
    } catch {
      Alert.alert(t.common.error);
    } finally {
      setBusy(null);
    }
  };

  const watchAd = () => {
    const params = { id: series.id, ep: String(n) };
    // iOS App Tracking Transparency explainer, shown once before the first ad.
    if (Platform.OS === 'ios' && !prefs.seenTracking) leaveTo({ pathname: '/tracking', params });
    else leaveTo({ pathname: '/ad-reward', params });
  };

  return (
    <View style={{ flex: 1 }}>
      <Pressable accessibilityLabel={t.common.close} onPress={close} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(10,8,14,0.72)' }} />

      <View style={{ marginTop: 'auto', maxHeight: '92%', backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: insets.bottom + 20, gap: 12 }}>
          <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <T v="h2" accessibilityRole="header">{t.paywall.title(n)}</T>
              <T v="small" color={colors.muted} numberOfLines={1}>{L(series.title)}</T>
            </View>
            <IconButton icon="close" label={t.common.close} bg={colors.surface2} onPress={close} />
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.bg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CoinDot />
              <T v="body">{t.paywall.balance(wallet.balance)}</T>
            </View>
            <Pressable accessibilityRole="button" onPress={() => toStore()} hitSlop={10}>
              <T v="bodyBold" color={colors.coin} style={{ fontSize: 16 }}>{t.paywall.topUp}</T>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            onPress={() => unlock('one')}
            style={({ pressed }) => ({ height: 56, borderRadius: 28, backgroundColor: colors.coin, alignItems: 'center', justifyContent: 'center', opacity: pressed || busy === 'one' ? 0.8 : 1 })}
          >
            <T v="button" color={colors.coinInkDark}>{t.paywall.unlockOne(price)}</T>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            onPress={() => unlock('ten')}
            style={{ minHeight: 56, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 16, opacity: busy === 'ten' ? 0.8 : 1 }}
          >
            <View>
              <T v="bodyBold">{t.paywall.unlockTen}</T>
              <T v="smallBold" color={colors.success} style={{ fontSize: 14 }}>{t.paywall.save}</T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="bodyBold">{bundle} {t.common.coins}</T>
              <T v="tiny" color={colors.faint} style={{ fontSize: 14, textDecorationLine: 'line-through' }}>{price * ECONOMY.bundleSize}</T>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!adsLeft}
            onPress={watchAd}
            style={{ height: 56, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, opacity: adsLeft ? 1 : 0.5 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="adVideo" size={22} strokeWidth={2} />
              <T v="bodyBold">{adsLeft ? t.paywall.ad : t.paywall.adLimit}</T>
            </View>
            <T v="small" color={colors.muted} style={{ fontSize: 14 }}>{t.paywall.adCount(wallet.adsToday, ECONOMY.adsPerDay)}</T>
          </Pressable>

          <T v="bodyBold" style={{ marginTop: 4 }}>{t.paywall.vipHead}</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable accessibilityRole="button" onPress={() => toStore('vip_weekly')} style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.lineStrong }}>
              <T v="bodyBold" style={{ fontSize: 16 }}>{t.paywall.weekly}</T>
              <T v="small" color={colors.muted}>{t.common.perWeek}</T>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => toStore('vip_monthly')} style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.cta }}>
              <T v="bodyBold" style={{ fontSize: 16 }}>{t.paywall.monthly}</T>
              <T v="small" color={colors.muted}>{t.common.perMonth}</T>
              <View style={{ position: 'absolute', top: -11, right: 10, paddingHorizontal: 8, borderRadius: 10, backgroundColor: colors.cta }}>
                <T v="tiny" style={{ fontSize: 12, fontFamily: 'Mukta_700Bold' }}>{t.paywall.best}</T>
              </View>
            </Pressable>
          </View>

          <T v="bodyBold" style={{ marginTop: 4 }}>{t.paywall.packs}</T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {COIN_PACKS.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`${p.coins} ${t.common.coins}, ${p.priceLabel}`}
                onPress={() => toStore(p.id)}
                style={{ flex: 1, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', gap: 2 }}
              >
                <T v="bodyBold" color={colors.coin} style={{ fontSize: 16 }}>{p.coins.toLocaleString('en-IN')}</T>
                <T v="tiny" color={colors.muted} style={{ fontSize: 12 }}>[₹]</T>
              </Pressable>
            ))}
          </View>
          <T v="tiny" color={colors.faint} center>{t.paywall.store}</T>
        </ScrollView>
      </View>
    </View>
  );
}
