import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { BalancePill, Button, ScreenState, T } from '@/components/ui';
import { ECONOMY } from '@/data/mock';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/** YYYY-MM-DD minus `days`, from the server's India-time "today" (check-in resets at IST midnight). */
const daysBefore = (today: string, days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);

/** Brief #9: welcome bonus, 7-day check-in, rewarded ads, one-time tasks. */
export default function RewardsScreen() {
  const { t, wallet, setWallet, following, prefs } = useApp();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  if (!wallet) return <ScreenState state="loading" />;

  const checkedToday = wallet.lastCheckIn === wallet.today;
  const continuing = wallet.lastCheckIn === daysBefore(wallet.today, 1);
  const streak = checkedToday || continuing ? wallet.checkInStreak : 0;
  // Index of today's slot in the 7-day strip.
  const todayIdx = checkedToday ? streak - 1 : streak % 7;
  const claimedUpTo = checkedToday ? todayIdx : continuing ? todayIdx - 1 : -1;
  const todayReward = ECONOMY.checkInRewards[todayIdx];

  const doCheckIn = async () => {
    setBusy(true);
    try {
      setWallet(await api.checkIn());
    } catch {
      /* already claimed */
    } finally {
      setBusy(false);
    }
  };

  const watchAd = () => {
    if (Platform.OS === 'ios' && !prefs.seenTracking) router.push('/tracking');
    else router.push('/ad-reward');
  };

  const claim = async (task: 'notifications' | 'follow') => {
    // TODO(push): request notification permission (expo-notifications) before claiming.
    try {
      setWallet(await api.claimTask(task));
    } catch {
      Alert.alert(t.common.error);
    }
  };

  const adsLeft = wallet.adsToday < ECONOMY.adsPerDay;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 8, gap: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="h2" accessibilityRole="header" style={{ fontSize: 26 }}>{t.rewards.title}</T>
        <BalancePill dark={false} />
      </View>

      <View style={{ padding: 16, borderRadius: 18, backgroundColor: colors.surface, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="h3">{t.rewards.checkin}</T>
          {streak > 0 && <T v="smallBold" color={colors.coin}>{t.rewards.streak(streak)}</T>}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {ECONOMY.checkInRewards.map((r, i) => {
            const claimed = i <= claimedUpTo;
            const isToday = i === todayIdx && !checkedToday;
            return (
              <View
                key={i}
                accessibilityLabel={`${t.rewards.day} ${i + 1}, ${claimed ? '✓' : `+${r}`}`}
                style={{
                  flex: 1, height: 62, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2,
                  backgroundColor: claimed ? colors.successBg : colors.bg,
                  borderWidth: isToday ? 2 : 0, borderColor: colors.coin,
                }}
              >
                <T v="tiny" color={colors.muted} style={{ fontSize: 12 }}>{t.rewards.day} {i + 1}</T>
                <T v="bodyBold" color={claimed ? colors.success : colors.coin} style={{ fontSize: 16 }}>{claimed ? '✓' : `+${r}`}</T>
              </View>
            );
          })}
        </View>
        <Button
          kind={checkedToday ? 'secondary' : 'gold'}
          height={52}
          disabled={checkedToday}
          loading={busy}
          label={checkedToday ? t.rewards.checked : t.rewards.check(todayReward)}
          onPress={doCheckIn}
        />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.surface }}>
        <Icon name="adVideo" size={28} color={colors.coin} strokeWidth={2} />
        <View style={{ flex: 1 }}>
          <T v="bodyBold">{t.rewards.ad(ECONOMY.adReward)}</T>
          <T v="small" color={colors.muted}>{t.rewards.adSub(wallet.adsToday, ECONOMY.adsPerDay)}</T>
        </View>
        <Button height={44} label={t.rewards.watch} disabled={!adsLeft} onPress={watchAd} style={{ paddingHorizontal: 18 }} />
      </View>

      <T v="h3" accessibilityRole="header" style={{ marginTop: 4 }}>{t.rewards.oneTime}</T>
      <TaskRow icon="gift" title={t.rewards.welcome} sub={t.rewards.welcomeSub(ECONOMY.welcomeBonus)} done={wallet.tasks.welcome} doneLabel={t.rewards.done} />
      <TaskRow
        icon="bell"
        title={t.rewards.notif}
        sub={t.rewards.notifSub(ECONOMY.notificationsReward)}
        done={wallet.tasks.notifications}
        doneLabel={t.rewards.done}
        action={t.rewards.turnOn}
        onAction={() => claim('notifications')}
      />
      <TaskRow
        icon="heart"
        title={t.rewards.followT}
        sub={`+${ECONOMY.followReward} ${t.common.coins}`}
        done={wallet.tasks.follow}
        doneLabel={t.rewards.done}
        action={following.length > 0 ? t.rewards.claim : t.rewards.go}
        onAction={() => (following.length > 0 ? claim('follow') : router.navigate('/discover'))}
      />
    </ScrollView>
  );
}

function TaskRow({ icon, title, sub, done, doneLabel, action, onAction }: { icon: IconName; title: string; sub: string; done: boolean; doneLabel: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
      <Icon name={icon} size={26} color={done ? colors.success : colors.coin} strokeWidth={2} />
      <View style={{ flex: 1 }}>
        <T v="bodyBold">{title}</T>
        <T v="small" color={done ? colors.success : colors.muted}>{sub}</T>
      </View>
      {done ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="check" size={20} color={colors.success} strokeWidth={2.6} />
          <T v="smallBold" color={colors.success}>{doneLabel}</T>
        </View>
      ) : action ? (
        <Button kind="secondary" height={44} label={action} onPress={onAction} style={{ paddingHorizontal: 16 }} />
      ) : null}
    </View>
  );
}
