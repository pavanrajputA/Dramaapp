import { Redirect, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from '@/components/ui';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/**
 * Dev-only screen gallery: open every screen directly, reset demo data,
 * switch language or text size. Deep link: exp://<host>/--/dev?reset=1&lang=hi&large=1&go=/store
 */
export default function DevScreen() {
  const { reset, lang, go, coins, large } = useLocalSearchParams<{ reset?: string; lang?: 'en' | 'hi'; go?: string; coins?: string; large?: string }>();
  const { reload, setLang, resetFlags, setLargeText } = useApp();
  const insets = useSafeAreaInsets();
  const [done, setDone] = useState(!reset && !lang && !go && !coins && !large);

  useEffect(() => {
    if (!__DEV__ || done) return;
    (async () => {
      if (reset) {
        await api.resetAll();
        resetFlags();
      }
      if (coins) await api.purchaseCoins(`coins_${coins}`);
      if (lang) setLang(lang);
      if (large) setLargeText(large === '1');
      await reload();
      setDone(true);
      if (go) router.replace(go as never);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!__DEV__) return <Redirect href="/" />;

  const links = [
    '/', '/discover', '/rewards', '/profile', '/series/mehendi-ke-raaz', '/player/mehendi-ke-raaz?ep=10',
    '/paywall?id=mehendi-ke-raaz&ep=11', '/store', '/success?id=mehendi-ke-raaz&ep=11&added=300', '/tracking',
    '/ad-reward?id=mehendi-ke-raaz&ep=11', '/sign-in', '/otp?phone=9876543210', '/delete-account',
  ];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, gap: 8 }}>
      <T v="h2">Screens</T>
      {links.map((l) => (
        <Pressable key={l} onPress={() => router.push(l as never)} style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surface }}>
          <T v="small">{l}</T>
        </Pressable>
      ))}
    </ScrollView>
  );
}
