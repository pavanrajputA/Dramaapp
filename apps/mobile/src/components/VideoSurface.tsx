import { useEventListener } from 'expo';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

type Props = {
  url: string | null | undefined;
  /** Only the visible item in a pager should play. */
  active: boolean;
  paused?: boolean;
  /** Shown until the first video frame renders (series poster art). */
  cover: React.ReactNode;
  loop?: boolean;
  startAt?: number;
  onTime?: (current: number, duration: number) => void;
  onEnd?: () => void;
};

/**
 * Full-bleed vertical video with the top/bottom gradient from the design.
 * Falls back to a coloured placeholder until a URL exists or the first frame renders.
 */
export function VideoSurface({ url, active, paused, cover, loop = false, startAt = 0, onTime, onEnd }: Props) {
  const [firstFrame, setFirstFrame] = useState(false);
  const started = useRef(false);
  const ended = useRef(false);
  const player = useVideoPlayer(url ?? null, (p) => {
    p.loop = loop;
    p.timeUpdateEventInterval = 1;
  });

  useEffect(() => {
    if (!url) return;
    if (active && !paused) {
      if (!started.current && startAt > 0) player.currentTime = startAt;
      // A finished video would otherwise stay frozen on its last frame when you come back to it.
      if (ended.current) {
        player.currentTime = 0;
        ended.current = false;
      }
      started.current = true;
      player.play();
    } else {
      // Pausing keeps the position (e.g. paywall sheet on top, switching tabs).
      player.pause();
    }
  }, [active, paused, url, player, startAt]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => onTime?.(currentTime, player.duration));
  useEventListener(player, 'playToEnd', () => {
    ended.current = true;
    onEnd?.();
  });

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]}>
      {!firstFrame && (
        <View style={StyleSheet.absoluteFill}>
          {cover}
          {url ? (
            <View style={styles.placeholder}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
        </View>
      )}
      {url ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          surfaceType="textureView"
          onFirstFrameRender={() => setFirstFrame(true)}
        />
      ) : null}
      <LinearGradient
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        colors={['rgba(21,17,27,0.8)', 'rgba(21,17,27,0.35)', 'rgba(21,17,27,0)', 'rgba(21,17,27,0)', 'rgba(21,17,27,0.94)']}
        locations={[0, 0.12, 0.24, 0.48, 0.8]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', padding: 24 },
});
