import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Poster } from '@/components/Poster';
import { Chip, ScreenState, T } from '@/components/ui';
import type { Genre, Series } from '@/data/types';
import { formatTime } from '@/navigation';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors, fonts } from '@/theme';

const GENRES: (Genre | 'all')[] = ['all', 'family', 'romance', 'revenge'];

export default function DiscoverScreen() {
  const { t, L, progress, fs } = useApp();
  const insets = useSafeAreaInsets();
  const [all, setAll] = useState<Series[]>([]);
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState<Genre | 'all'>('all');
  const [results, setResults] = useState<Series[] | null>(null);

  useEffect(() => {
    api.getSeriesList().then(setAll);
  }, []);
  useEffect(() => {
    if (!q.trim()) return setResults(null);
    api.searchSeries(q).then(setResults);
  }, [q]);

  const filtered = useMemo(() => (genre === 'all' ? all : all.filter((s) => s.genres.includes(genre))), [all, genre]);
  const trending = filtered.filter((s) => s.trendingRank).sort((a, b) => a.trendingRank! - b.trendingRank!);
  const fresh = filtered.filter((s) => s.isNew);

  // Most recently watched series.
  const last = Object.values(progress).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const lastSeries = last ? api.getSeriesSync(last.seriesId) : undefined;

  const openSeries = (s: Series) => router.push({ pathname: '/series/[id]', params: { id: s.id } });

  if (all.length === 0) return <ScreenState state="loading" />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 24, gap: 22 }} keyboardShouldPersistTaps="handled">
      <View style={{ paddingHorizontal: 16, gap: 12 }}>
        <T v="h2" accessibilityRole="header" style={{ fontSize: 26 }}>{t.discover.title}</T>
        <View style={{ height: 52, borderRadius: 26, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={22} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t.discover.search}
            placeholderTextColor={colors.faint}
            accessibilityLabel={t.discover.search}
            returnKeyType="search"
            style={{ flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: fs(17), paddingVertical: 0 }}
          />
          {q.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel={t.common.close} onPress={() => setQ('')} hitSlop={10}>
              <Icon name="close" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>
        {!results && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {GENRES.map((g) => (
              <Chip key={g} label={t.genres[g]} active={g === genre} onPress={() => setGenre(g)} />
            ))}
          </ScrollView>
        )}
      </View>

      {results ? (
        <View style={{ paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {results.length === 0 && <T v="body" color={colors.muted}>{t.discover.empty}</T>}
          {results.map((s) => (
            <Tile key={s.id} series={s} onPress={() => openSeries(s)} width="31%" />
          ))}
        </View>
      ) : (
        <>
          {lastSeries && last && (
            <View style={{ paddingHorizontal: 16, gap: 10 }}>
              <T v="h3" accessibilityRole="header">{t.discover.cont}</T>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/player/[id]', params: { id: lastSeries.id, ep: String(last.episode) } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 18, backgroundColor: colors.surface }}
              >
                <Poster series={lastSeries} variant="thumb" style={{ width: 64, height: 86 }} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="title">{L(lastSeries.title)}</T>
                  <T v="small" color={colors.muted}>{last.positionSec >= 1 ? t.discover.left(last.episode, formatTime(last.positionSec)) : `${t.common.episode} ${last.episode}`}</T>
                  <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.surface2 }}>
                    <View style={{ width: `${Math.round((last.episode / lastSeries.episodeCount) * 100)}%`, height: 4, borderRadius: 2, backgroundColor: colors.cta }} />
                  </View>
                </View>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.cta, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="play" size={22} />
                </View>
              </Pressable>
            </View>
          )}

          {trending.length > 0 && (
            <Row title={t.discover.trend}>
              {trending.map((s) => <Tile key={s.id} series={s} rank={s.trendingRank} onPress={() => openSeries(s)} />)}
            </Row>
          )}
          {fresh.length > 0 && (
            <Row title={t.discover.fresh}>
              {fresh.map((s) => <Tile key={s.id} series={s} tag={t.discover.newTag} onPress={() => openSeries(s)} />)}
            </Row>
          )}
          <Row title={t.discover.all}>
            {filtered.map((s) => <Tile key={s.id} series={s} onPress={() => openSeries(s)} />)}
          </Row>
        </>
      )}
    </ScrollView>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <T v="h3" accessibilityRole="header" style={{ paddingHorizontal: 16 }}>{title}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        {children}
      </ScrollView>
    </View>
  );
}

function Tile({ series, rank, tag, onPress, width = 112 }: { series: Series; rank?: number; tag?: string; onPress: () => void; width?: number | `${number}%` }) {
  const { L, t } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={L(series.title)} onPress={onPress} style={{ width, gap: 4 }}>
      <Poster series={series} style={{ height: 160 }}>
        <View style={{ position: 'absolute', top: 6, left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          {rank != null ? (
            <T v="h1" style={{ fontSize: 34, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6 }}>{rank}</T>
          ) : <View />}
          {tag && (
            <View style={{ paddingHorizontal: 8, borderRadius: 8, backgroundColor: colors.cta }}>
              <T v="tiny" style={{ fontFamily: 'Mukta_700Bold' }}>{tag}</T>
            </View>
          )}
        </View>
      </Poster>
      <T v="tiny" color={colors.muted}>{series.episodeCount} {t.common.episodes}</T>
    </Pressable>
  );
}
