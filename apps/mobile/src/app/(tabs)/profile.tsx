import { router } from 'expo-router';
import React from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Button, CoinDot, ScreenState, T } from '@/components/ui';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/** Brief #11: balance, VIP renewal date, EN/HI, text size, delete account. */
export default function ProfileScreen() {
  const { t, prefs, setLang, setLargeText, wallet, user, setWallet, setUser, reload, resetFlags } = useApp();
  const insets = useSafeAreaInsets();
  if (!wallet) return <ScreenState state="loading" />;

  const renews = wallet.vipRenewsAt
    ? new Date(wallet.vipRenewsAt).toLocaleDateString(prefs.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;
  const rowH = prefs.largeText ? 56 : 50;

  const rows: { label: string; onPress: () => void }[] = [
    { label: t.profile.restore, onPress: async () => { setWallet(await api.restorePurchases()); Alert.alert(t.store.restored); } },
    { label: t.profile.help, onPress: () => Linking.openURL('mailto:support@example.com') },
    { label: t.profile.privacy, onPress: () => Linking.openURL('https://example.com/privacy') },
    { label: t.profile.terms, onPress: () => Linking.openURL('https://example.com/terms') },
    ...(user ? [{ label: t.profile.signOut, onPress: async () => { await api.signOut(); setUser(null); } }] : []),
    ...(__DEV__ ? [{ label: t.profile.reset, onPress: async () => { await api.resetAll(); resetFlags(); await reload(); router.navigate('/'); } }] : []),
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, gap: 16 }}>
      {/* Account */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.cta, alignItems: 'center', justifyContent: 'center' }}>
          {user ? <T v="h2">{user.name[0]}</T> : <Icon name="user" size={30} />}
        </View>
        <View style={{ flex: 1 }}>
          <T v="h3">{user ? user.name : t.profile.guest}</T>
          <T v="small" color={colors.muted}>{user ? user.phone ?? user.provider : t.profile.guestSub}</T>
        </View>
        {!user && <Button height={44} label={t.profile.signIn} onPress={() => router.push('/sign-in')} style={{ paddingHorizontal: 18 }} />}
      </View>

      {/* Coins + VIP */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, padding: 14, borderRadius: 18, backgroundColor: colors.surface, gap: 4 }}>
          <T v="small" color={colors.muted}>{t.profile.coins}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <CoinDot />
            <T v="h2" style={{ fontFamily: 'Mukta_700Bold' }}>{wallet.balance.toLocaleString('en-IN')}</T>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('/store')} hitSlop={8} style={{ minHeight: 32, justifyContent: 'center' }}>
            <T v="bodyBold" color={colors.coin} style={{ fontSize: 16 }}>{t.profile.topUp}</T>
          </Pressable>
        </View>
        <View style={{ flex: 1, padding: 14, borderRadius: 18, backgroundColor: colors.surface, gap: 4 }}>
          <T v="small" color={colors.muted}>VIP</T>
          <T v="bodyBold">{wallet.vipPlan ? t.profile.vip(wallet.vipPlan === 'vip_weekly' ? t.profile.weekly : t.profile.monthly) : t.profile.noVip}</T>
          {renews && <T v="tiny" color={colors.muted}>{t.profile.renews(renews)}</T>}
          <Pressable
            accessibilityRole="button"
            // Managing a live subscription happens in the store's own settings.
            onPress={() => (wallet.vipPlan ? Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions') : router.push({ pathname: '/store', params: { pick: 'vip_monthly' } }))}
            hitSlop={8}
            style={{ minHeight: 32, justifyContent: 'center' }}
          >
            <T v="bodyBold" color={colors.coin} style={{ fontSize: 16 }}>{wallet.vipPlan ? t.profile.manage : t.profile.getVip}</T>
          </Pressable>
        </View>
      </View>

      {/* Language + text size */}
      <View style={{ padding: 16, borderRadius: 18, backgroundColor: colors.surface, gap: 10 }}>
        <T v="bodyBold">{t.profile.language}</T>
        <Segmented
          options={[{ key: 'en', label: 'English' }, { key: 'hi', label: 'हिंदी' }]}
          value={prefs.lang}
          onChange={(k) => setLang(k as 'en' | 'hi')}
          label={t.profile.language}
        />
        <T v="bodyBold" style={{ marginTop: 6 }}>{t.profile.textSize}</T>
        <Segmented
          options={[{ key: 'n', label: t.profile.normal }, { key: 'l', label: t.profile.large, big: true }]}
          value={prefs.largeText ? 'l' : 'n'}
          onChange={(k) => setLargeText(k === 'l')}
          label={t.profile.textSize}
        />
      </View>

      {/* Links */}
      <View style={{ borderRadius: 18, backgroundColor: colors.surface, overflow: 'hidden' }}>
        {rows.map((r) => (
          <Pressable
            key={r.label}
            accessibilityRole="button"
            onPress={r.onPress}
            style={({ pressed }) => ({ minHeight: rowH, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: pressed ? colors.surface2 : 'transparent' })}
          >
            <T v="bodyBold" style={{ fontFamily: 'Mukta_600SemiBold' }}>{r.label}</T>
            <Icon name="chevronRight" size={20} color={colors.muted} />
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => router.push('/delete-account')} style={{ minHeight: rowH, paddingHorizontal: 16, justifyContent: 'center' }}>
          <T v="bodyBold" color={colors.danger}>{t.profile.del}</T>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Segmented({ options, value, onChange, label }: { options: { key: string; label: string; big?: boolean }[]; value: string; onChange: (k: string) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', padding: 4, borderRadius: 26, backgroundColor: colors.bg }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.key)}
            style={{ flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.text : 'transparent' }}
          >
            <T v="bodyBold" color={on ? colors.bg : colors.muted} style={o.big ? { fontSize: 20 } : undefined}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
