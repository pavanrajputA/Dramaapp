import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { BackButton, Button, CoinDot, T } from '@/components/ui';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/** Store requirement: in-app account deletion. */
export default function DeleteAccountScreen() {
  const { t, wallet, reload } = useApp();
  const insets = useSafeAreaInsets();
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);

  const del = async () => {
    setBusy(true);
    await api.deleteAccount();
    await reload();
    setBusy(false);
    // Back to the For You tab (pops Delete + anything above the tabs).
    router.dismissTo('/');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20, gap: 16 }}>
      <BackButton bg={colors.surface} />
      <T v="h1" accessibilityRole="header" style={{ marginTop: 8 }}>{t.del.title}</T>
      <T v="body" color={colors.textSoft}>{t.del.intro}</T>

      <View style={{ padding: 16, borderRadius: 18, backgroundColor: colors.surface, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <CoinDot />
          <T v="bodyBold">{t.del.l1(wallet?.balance ?? 0)}</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="lock" size={22} color={colors.danger} />
          <T v="bodyBold">{t.del.l2}</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="user" size={22} color={colors.danger} strokeWidth={2} />
          <T v="bodyBold">{t.del.l3}</T>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: 18, backgroundColor: '#3A2A12', borderWidth: 1, borderColor: '#6B4E1F' }}>
        <Icon name="warning" size={24} color={colors.coin} />
        <T v="small" style={{ flex: 1 }}>{t.del.vip}</T>
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: ack }}
        onPress={() => setAck((a) => !a)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
      >
        <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: ack ? colors.cta : colors.lineStrong, backgroundColor: ack ? colors.cta : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {ack && <Icon name="check" size={18} strokeWidth={3} />}
        </View>
        <T v="body" style={{ flex: 1 }}>{t.del.ack}</T>
      </Pressable>

      <Button kind="danger" label={t.del.del} disabled={!ack} loading={busy} onPress={del} />
      <Button kind="secondary" label={t.del.keep} onPress={() => router.back()} />
    </ScrollView>
  );
}
