import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { BackButton, Button, T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/** iOS App Tracking Transparency explainer, shown once before the first rewarded ad. */
export default function TrackingScreen() {
  const params = useLocalSearchParams<{ id?: string; ep?: string }>();
  const { t, markTrackingSeen } = useApp();
  const insets = useSafeAreaInsets();

  const next = () => {
    markTrackingSeen();
    // TODO(ads): call expo-tracking-transparency requestTrackingPermissionsAsync() here.
    router.replace({ pathname: '/ad-reward', params });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20, gap: 18 }}>
      <BackButton bg={colors.surface} />
      <View style={{ alignSelf: 'center', marginTop: 24, width: 96, height: 96, borderRadius: 48, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="adVideo" size={44} color={colors.coin} strokeWidth={2} />
      </View>
      <T v="h1" center accessibilityRole="header">{t.tracking.title}</T>
      <T v="body" center color={colors.textSoft}>{t.tracking.body}</T>
      <View style={{ gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.surface }}>
        {[t.tracking.p1, t.tracking.p2, t.tracking.p3].map((p) => (
          <View key={p} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Icon name="check" size={22} color={colors.success} strokeWidth={2.6} />
            <T v="body" style={{ flex: 1 }}>{p}</T>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 'auto', gap: 10 }}>
        <Button label={t.tracking.cont} onPress={next} />
        <T v="tiny" center color={colors.faint}>{t.tracking.note}</T>
      </View>
    </ScrollView>
  );
}
