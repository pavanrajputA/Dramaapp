import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Share, StyleSheet, View, type ListViewToken as ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Poster } from '@/components/Poster';
import { BalancePill, Chip, CoinDot, RailButton, ScreenState, T } from '@/components/ui';
import { VideoSurface } from '@/components/VideoSurface';
import { ECONOMY } from '@/data/mock';
import type { FeedItem } from '@/data/types';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme';

/** For You: full-screen vertical feed. Item 0 on first launch is Episode 1 with the welcome bonus. */
export default function FeedScreen() {
  const { prefs, markWelcomed, setWallet } = useApp();
  const { i: startParam } = useLocalSearchParams<{ i?: string }>();
  const listRef = useRef<FlatList<FeedItem>>(null);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [height, setHeight] = useState(0);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    api.getFeed().then(setItems, () => setItems([]));
  }, []);

  // Brief #1 + #9: autoplay without sign-up and grant the welcome bonus once.
  useEffect(() => {
    if (prefs.welcomed) return;
    api.claimWelcome().then((w) => {
      setWallet(w);
      setShowWelcome(true);
      markWelcomed();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.welcomed]);

  useEffect(() => {
    if (!showWelcome) return;
    const id = setTimeout(() => setShowWelcome(false), 6000);
    return () => clearTimeout(id);
  }, [showWelcome]);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems[0];
    if (first?.index != null) {
      setActive(first.index);
      if (first.index > 0) setShowWelcome(false);
    }
  }).current;

  // Deep link /?i=N jumps to feed item N (handy for testing and share links later).
  useEffect(() => {
    const n = Number(startParam);
    if (height > 0 && items.length > n && n >= 0 && !Number.isNaN(n)) {
      listRef.current?.scrollToIndex({ index: n, animated: false });
    }
  }, [startParam, height, items.length]);

  return (
    <View testID="feed-root" style={{ flex: 1, backgroundColor: colors.bg }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {items.length === 0 && <ScreenState state="loading" />}
      {height > 0 && items.length > 0 && (
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(it) => it.series.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={height}
          snapToAlignment="start"
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          renderItem={({ item, index }) => (
            <FeedCard
              item={item}
              height={height}
              active={focused && index === active}
              showWelcome={index === 0 && showWelcome}
            />
          )}
        />
      )}
    </View>
  );
}

function FeedCard({ item, height, active, showWelcome }: { item: FeedItem; height: number; active: boolean; showWelcome: boolean }) {
  const { t, L, prefs, setLang, following, setFollowing } = useApp();
  const insets = useSafeAreaInsets();
  const [progress, setProgress] = useState(0);
  const s = item.series;
  const isEp1 = item.kind === 'episode1';
  const isFollowing = following.includes(s.id);

  const openPlayer = (ep: number) => router.push({ pathname: '/player/[id]', params: { id: s.id, ep: String(ep) } });
  const share = () => Share.share({ message: `${L(s.title)} – ${L(s.hook)}` });
  const follow = async () => setFollowing(await api.toggleFollow(s.id));

  return (
    <View style={{ height, overflow: 'hidden' }}>
      <VideoSurface
        url={s.trailerUrl}
        active={active}
        cover={<Poster series={s} variant="hero" style={StyleSheet.absoluteFill} />}
        loop={!isEp1}
        onTime={(c, d) => d > 0 && setProgress(c / d)}
        // Brief #3: back-to-back – when Episode 1 ends, continue straight into Episode 2.
        onEnd={() => isEp1 && active && openPlayer(2)}
      />

      {/* Top bar */}
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        {isEp1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={prefs.lang === 'en' ? 'Switch to Hindi' : 'English में बदलें'}
            onPress={() => setLang(prefs.lang === 'en' ? 'hi' : 'en')}
            style={{ height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.scrim, justifyContent: 'center' }}
          >
            <T v="bodyBold" style={{ fontSize: 16 }}>{t.feed.langPill}</T>
          </Pressable>
        ) : (
          <T v="h2">{t.feed.heading}</T>
        )}
        <BalancePill />
      </View>

      {showWelcome && (
        <View style={{ position: 'absolute', top: insets.top + 72, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
          <CoinDot size={44} />
          <View style={{ flex: 1 }}>
            <T v="title">{t.feed.welcome(ECONOMY.welcomeBonus)}</T>
            <T v="small" color={colors.muted}>{t.feed.welcomeSub}</T>
          </View>
        </View>
      )}

      {!isEp1 && (
        <View style={{ position: 'absolute', top: insets.top + 72, left: 16, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 16, backgroundColor: colors.cta }}>
          <T v="smallBold">{t.feed.trailer}</T>
        </View>
      )}

      {/* Right rail */}
      <View style={{ position: 'absolute', right: 12, bottom: isEp1 ? 150 : 190, gap: 18, alignItems: 'center' }}>
        <RailButton icon={isFollowing ? 'check' : 'plus'} label={isFollowing ? t.common.following : t.common.follow} active={isFollowing} onPress={follow} />
        <RailButton icon="list" label={t.common.episodes} onPress={() => router.push({ pathname: '/series/[id]', params: { id: s.id } })} />
        <RailButton icon="share" label={t.common.share} onPress={share} />
      </View>

      {/* Info */}
      <View style={{ position: 'absolute', left: 16, right: 84, bottom: isEp1 ? 76 : 96, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {s.genres.slice(0, 2).map((g) => <Chip key={g} label={t.genres[g]} dark />)}
        </View>
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/series/[id]', params: { id: s.id } })}>
          <T v="h2" style={{ fontSize: 26 }}>{L(s.title)}</T>
        </Pressable>
        <T v="body" color={colors.textSoft} numberOfLines={3}>{L(s.hook)}</T>
        <T v="small" color={colors.muted}>
          {isEp1 ? t.feed.epMeta(1, s.episodeCount, s.freeEpisodes) : t.feed.trailerMeta(s.episodeCount, s.freeEpisodes)}
        </T>
      </View>

      {isEp1 ? (
        <>
          <View style={{ position: 'absolute', left: 16, right: 16, bottom: 52, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)' }}>
            <View style={{ width: `${Math.round(progress * 100)}%`, height: 4, borderRadius: 2, backgroundColor: colors.text }} />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => openPlayer(2)}
            style={{ position: 'absolute', left: 0, right: 0, bottom: 10, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            <T v="smallBold" color={colors.textSoft}>{t.feed.swipe(2)}</T>
            <Icon name="chevronRight" size={18} strokeWidth={2.4} color={colors.textSoft} />
          </Pressable>
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => openPlayer(1)}
          style={{ position: 'absolute', left: 16, right: 16, bottom: 24, height: 52, borderRadius: 26, backgroundColor: colors.cta, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          <Icon name="play" size={20} />
          <T v="button">{t.feed.watchEp1}</T>
        </Pressable>
      )}
    </View>
  );
}
