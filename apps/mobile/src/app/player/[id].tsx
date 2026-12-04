import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Share, StyleSheet, View, type ListViewToken as ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Poster } from '@/components/Poster';
import { BackButton, Button, RailButton, ScreenState, T } from '@/components/ui';
import { VideoSurface } from '@/components/VideoSurface';
import type { Episode, Series } from '@/data/types';
import { formatTime, openPaywall } from '@/navigation';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { useSeries } from '@/state/useSeries';
import { colors } from '@/theme';

/** Back-to-back player: swipe up/down between episodes of one series. */
export default function PlayerScreen() {
  const { id, ep } = useLocalSearchParams<{ id: string; ep?: string }>();
  const { series, status: seriesStatus, retry: retrySeries } = useSeries(id);
  const { wallet, progress } = useApp();

  // Episodes come from the API for this viewer: locked ones have no video URL.
  // Re-load after an unlock / VIP so the new video URLs arrive.
  const [episodes, setEpisodes] = useState<api.EpisodeView[]>([]);
  const [epError, setEpError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const unlockKey = `${wallet?.vipPlan}|${wallet?.unlocked.length}`;
  useEffect(() => {
    let live = true;
    setEpError(false);
    api.getEpisodes(id).then(
      (e) => live && setEpisodes(e),
      () => live && setEpError(true),
    );
    return () => {
      live = false;
    };
  }, [id, unlockKey, attempt]);
  const count = episodes.length || series?.episodeCount || 1;
  const startIndex = Math.max(0, Math.min(count - 1, Number(ep ?? 1) - 1));

  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(startIndex);
  const [focused, setFocused] = useState(true);
  const listRef = useRef<FlatList<Episode>>(null);
  const paywalledFor = useRef<number | null>(null);

  // Resume position only for the episode we were last on.
  const resume = progress[id];
  const resumeAt = resume && resume.episode === startIndex + 1 ? resume.positionSec : 0;

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  // Coming back here with a new ?ep= (e.g. after unlocking from Success) jumps to it.
  useEffect(() => {
    if (height > 0 && startIndex !== active) {
      listRef.current?.scrollToIndex({ index: startIndex, animated: false });
      setActive(startIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startIndex, height]);

  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const i = viewableItems[0]?.index;
    if (i != null) setActive(i);
  }).current;

  // Brief #5: show the paywall sheet automatically on the first locked episode.
  useEffect(() => {
    if (!series || !wallet || !focused) return;
    const n = active + 1;
    // Swiping back to an open episode re-arms the sheet for the next locked one.
    if (api.isEpisodeOpen(wallet, series, n)) {
      paywalledFor.current = null;
      return;
    }
    if (paywalledFor.current !== n) {
      paywalledFor.current = n;
      openPaywall(series.id, n);
    }
  }, [active, series, wallet, focused]);

  const goNext = useCallback(() => {
    if (active < episodes.length - 1) listRef.current?.scrollToIndex({ index: active + 1, animated: true });
  }, [active, episodes.length]);

  if (seriesStatus !== 'ready' || !series) {
    return <ScreenState dark state={seriesStatus === 'ready' ? 'loading' : seriesStatus} onRetry={retrySeries} />;
  }
  // First load failed (offline): say so with a retry instead of a black screen.
  if (episodes.length === 0 && epError) return <ScreenState dark state="error" onRetry={() => setAttempt((a) => a + 1)} />;
  if (!wallet || episodes.length === 0) return <ScreenState dark state="loading" />;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {height > 0 && (
        <FlatList
          ref={listRef}
          data={episodes}
          keyExtractor={(e) => e.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={height}
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          initialScrollIndex={startIndex}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          renderItem={({ item, index }) => (
            <EpisodePage
              series={series}
              episode={item}
              height={height}
              active={focused && index === active}
              open={api.isEpisodeOpen(wallet, series, item.number)}
              nextOpen={index + 1 < episodes.length ? api.isEpisodeOpen(wallet, series, item.number + 1) : null}
              startAt={index === startIndex ? resumeAt : 0}
              onEnd={goNext}
              onNext={goNext}
            />
          )}
        />
      )}
    </View>
  );
}

type PageProps = {
  series: Series;
  episode: Episode;
  height: number;
  active: boolean;
  open: boolean;
  nextOpen: boolean | null;
  startAt: number;
  onEnd: () => void;
  onNext: () => void;
};

function EpisodePage({ series, episode, height, active, open, nextOpen, startAt, onEnd, onNext }: PageProps) {
  const { t, L, setProgress } = useApp();
  const insets = useSafeAreaInsets();
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState({ c: startAt, d: episode.durationSec });
  const [showResumed, setShowResumed] = useState(startAt > 0);
  const lastSaved = useRef(0);
  const n = episode.number;

  useEffect(() => {
    if (!showResumed) return;
    const id = setTimeout(() => setShowResumed(false), 3500);
    return () => clearTimeout(id);
  }, [showResumed]);

  useEffect(() => {
    if (!active) setPaused(false);
  }, [active]);

  // Brief: progress saves every 5 seconds.
  const onTime = (c: number, d: number) => {
    setTime({ c, d: d || episode.durationSec });
    if (Math.abs(c - lastSaved.current) >= 5) {
      lastSaved.current = c;
      api.saveProgress({ seriesId: series.id, episode: n, positionSec: c }).then(setProgress);
    }
  };

  const handleEnd = () => {
    api.saveProgress({ seriesId: series.id, episode: Math.min(n + 1, series.episodeCount), positionSec: 0 }).then(setProgress);
    onEnd();
  };

  const pct = time.d > 0 ? Math.min(1, time.c / time.d) : 0;
  const isLast = n === series.episodeCount;

  return (
    <View style={{ height, overflow: 'hidden' }}>
      {open ? (
        <VideoSurface
          url={episode.videoUrl}
          active={active}
          paused={paused}
          cover={<Poster series={series} variant="hero" style={StyleSheet.absoluteFill} />}
          startAt={startAt}
          onTime={onTime}
          onEnd={handleEnd}
        />
      ) : (
        <Poster series={series} variant="hero" style={{ flex: 1 }}>
          <View style={{ ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10,8,14,0.6)', alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="lock" size={32} color={colors.coin} />
          </View>
          <T v="h2" center>{t.player.locked(n)}</T>
          <Button label={t.player.unlockCta} onPress={() => openPaywall(series.id, n)} style={{ alignSelf: 'stretch' }} />
          </View>
        </Poster>
      )}

      {/* Tap anywhere to pause / play */}
      {open && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={paused ? t.player.play : t.player.pause}
          onPress={() => setPaused((p) => !p)}
          // Full screen so the ▶ sits in the exact centre. Header, side buttons and the
          // "Up next" card are rendered after this, so they stay on top and keep their taps.
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}
        >
          {paused && (
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="play" size={30} />
            </View>
          )}
        </Pressable>
      )}

      {/* Header */}
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton />
        <View style={{ flex: 1 }}>
          <T v="title" numberOfLines={1}>{L(series.title)}</T>
          <T v="small" color={colors.muted}>{t.player.of(n, series.episodeCount)}</T>
        </View>
      </View>

      {showResumed && active && (
        <View style={{ position: 'absolute', top: insets.top + 68, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <Icon name="resume" size={18} />
          <T v="smallBold">{t.player.resumed(formatTime(startAt))}</T>
        </View>
      )}

      {open && (
        <>
          <View style={{ position: 'absolute', right: 12, bottom: insets.bottom + 230, gap: 18, alignItems: 'center' }}>
            <RailButton icon="list" label={t.common.episodes} onPress={() => router.push({ pathname: '/series/[id]', params: { id: series.id } })} />
            <RailButton icon="share" label={t.common.share} onPress={() => Share.share({ message: `${L(series.title)} – ${t.common.episode} ${n}` })} />
          </View>

          <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 120, gap: 10 }}>
            <T v="title" style={{ fontSize: 19 }}>{t.player.epTitle(n, L(episode.title))}</T>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)' }}>
              <View style={{ width: `${Math.round(pct * 100)}%`, height: 6, borderRadius: 3, backgroundColor: colors.cta }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="small" color={colors.muted}>{formatTime(time.c)}</T>
              <T v="small" color={colors.muted}>{formatTime(time.d)}</T>
            </View>
          </View>

          {isLast ? (
            <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 40, height: 64, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
              <T v="bodyBold">{t.player.finished}</T>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={nextOpen ? onNext : () => openPaywall(series.id, n + 1)}
              style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 40, minHeight: 64, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}
            >
              <Icon name="chevronUp" size={22} strokeWidth={2.4} />
              <View style={{ flex: 1 }}>
                <T v="bodyBold" style={{ fontSize: 16 }}>{t.player.next(n + 1)}</T>
                <T v="small" color={colors.muted} style={{ fontSize: 14 }}>{n > 1 ? t.player.swipe(n - 1) : t.player.swipeFirst}</T>
              </View>
              {!nextOpen && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="lock" size={14} color={colors.coin} />
                  <T v="bodyBold" color={colors.coin} style={{ fontSize: 16 }}>{series.coinPrice}</T>
                </View>
              )}
            </Pressable>
          )}
          <T v="tiny" color={colors.faint} center style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 12 }}>
            {t.player.saves}
          </T>
        </>
      )}
    </View>
  );
}
