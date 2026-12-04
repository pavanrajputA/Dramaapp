import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Poster } from '@/components/Poster';
import { BackButton, Button, Chip, ScreenState, T } from '@/components/ui';
import { useSeries } from '@/state/useSeries';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

const PAGE = 20;

export default function SeriesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { series, status, retry } = useSeries(id);
  const { t, L, wallet, progress, following, setFollowing } = useApp();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  // 5 columns: 16 px side padding, 8 px gaps.
  const cell = Math.floor((screenW - 32 - 4 * 8) / 5);
  const p = progress[id];
  const current = p?.episode ?? 0;
  const [page, setPage] = useState(Math.max(0, Math.floor((Math.max(current, 1) - 1) / PAGE)));

  if (status !== 'ready' || !series) return <ScreenState state={status === 'ready' ? 'loading' : status} onRetry={retry} />;
  if (!wallet) return <ScreenState state="loading" />;
  const isFollowing = following.includes(series.id);
  const pages = Math.ceil(series.episodeCount / PAGE);
  const from = page * PAGE + 1;
  const to = Math.min(series.episodeCount, from + PAGE - 1);

  const openEpisode = (n: number) => {
    if (api.isEpisodeOpen(wallet, series, n)) router.push({ pathname: '/player/[id]', params: { id: series.id, ep: String(n) } });
    else router.push({ pathname: '/paywall', params: { id: series.id, ep: String(n) } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <Poster series={series} variant="hero" style={{ height: 300 }}>
          <LinearGradient colors={['rgba(21,17,27,0)', colors.bg]} locations={[0.45, 1]} style={{ position: 'absolute', inset: 0 }} pointerEvents="none" />
          <View style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
            <BackButton />
          </View>
        </Poster>

        <View style={{ marginTop: -72, paddingHorizontal: 16, gap: 10 }}>
          <T v="h1" accessibilityRole="header">{L(series.title)}</T>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {series.genres.map((g) => <Chip key={g} label={t.genres[g]} />)}
          </View>
          <T v="body" color={colors.textSoft}>{L(series.hook)}</T>
          <T v="small" color={colors.muted}>{t.series.meta(series.episodeCount)}</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Button
              style={{ flex: 1 }}
              height={52}
              icon="play"
              label={current > 0 ? t.series.cont(current) : t.series.start}
              onPress={() => openEpisode(current > 0 ? current : 1)}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.series.followSeries}
              accessibilityState={{ selected: isFollowing }}
              onPress={async () => setFollowing(await api.toggleFollow(series.id))}
              style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: isFollowing ? colors.cta : colors.surface2, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name={isFollowing ? 'check' : 'plus'} />
            </Pressable>
          </View>
        </View>

        <View style={{ marginTop: 28, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="h3" accessibilityRole="header">{t.common.episodes}</T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {Array.from({ length: pages }, (_, i) => {
              const a = i * PAGE + 1;
              const b = Math.min(series.episodeCount, a + PAGE - 1);
              return <Chip key={i} label={`${a}–${b}`} active={i === page} onPress={() => setPage(i)} />;
            })}
          </View>
        </View>

        <View style={{ marginTop: 16, paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {Array.from({ length: to - from + 1 }, (_, i) => {
            const n = from + i;
            const open = api.isEpisodeOpen(wallet, series, n);
            const isCurrent = n === current;
            const watched = current > 0 && n < current;
            return (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={`${t.common.episode} ${n}${open ? '' : `, ${series.coinPrice} ${t.common.coins}`}`}
                onPress={() => openEpisode(n)}
                style={{
                  width: cell,
                  height: 56,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isCurrent ? colors.cta : open ? colors.surface2 : colors.bg,
                  borderWidth: open ? 0 : 1,
                  borderColor: colors.line,
                }}
              >
                <T v="title">{n}</T>
                {!open && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Icon name="lock" size={11} color={colors.coin} />
                    <T v="tiny" color={colors.coin} style={{ fontFamily: 'Mukta_700Bold' }}>{series.coinPrice}</T>
                  </View>
                )}
                {watched && open && <T v="tiny" color={colors.success} style={{ fontSize: 12 }}>{t.series.watched}</T>}
              </Pressable>
            );
          })}
        </View>
        <T v="small" color={colors.muted} center style={{ marginTop: 18, paddingHorizontal: 16, fontSize: 14 }}>
          {t.series.foot(series.freeEpisodes)}
        </T>
      </ScrollView>
    </View>
  );
}
