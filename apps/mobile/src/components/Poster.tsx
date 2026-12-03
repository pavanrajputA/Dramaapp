import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Series } from '@/data/types';
import { useApp } from '@/state/AppState';
import { T } from './ui';

/** Mix a hex colour toward white (amt > 0) or black (amt < 0). */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)),
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

type Props = {
  series: Series;
  /** card: Discover tiles · hero: Series header / video cover · thumb: small list thumbnail */
  variant?: 'card' | 'hero' | 'thumb';
  /** Draw the title on the art (off for hero, where the screen shows it in text). */
  showTitle?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

/**
 * Series artwork. Uses `series.posterUrl` when the real poster exists; until then it
 * draws a styled placeholder in the series colour (gradient, ornament rings, title),
 * so screens never show a grey box or "[Series poster]".
 */
export function Poster({ series, variant = 'card', showTitle = variant === 'card', style, children }: Props) {
  const { L, prefs } = useApp();
  const base = series.posterColor;
  const radius = variant === 'hero' ? 0 : variant === 'thumb' ? 10 : 14;
  const ring = variant === 'thumb' ? 60 : variant === 'card' ? 150 : 420;

  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius, backgroundColor: base }, style]} accessibilityIgnoresInvertColors>
      {series.posterUrl ? (
        <Image source={{ uri: series.posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <>
          <LinearGradient
            colors={[shade(base, 0.28), base, shade(base, -0.55)]}
            locations={[0, 0.45, 1]}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {/* Ornament: soft concentric rings, like a mandala / spotlight behind the title. */}
          <View pointerEvents="none" style={[styles.ringWrap, { top: variant === 'hero' ? '8%' : '-10%' }]}>
            {[1, 0.72, 0.46].map((k) => (
              <View
                key={k}
                style={{
                  position: 'absolute',
                  width: ring * k,
                  height: ring * k,
                  borderRadius: (ring * k) / 2,
                  borderWidth: variant === 'thumb' ? 1 : 2,
                  borderColor: 'rgba(255,255,255,0.10)',
                  backgroundColor: k === 0.46 ? 'rgba(246,185,64,0.10)' : 'transparent',
                }}
              />
            ))}
          </View>
          {/* Big faint first letter of the title as a watermark. */}
          {variant !== 'thumb' && (
            <T
              v="h1"
              pointerEvents="none"
              style={{
                position: 'absolute',
                right: variant === 'hero' ? 24 : 4,
                top: variant === 'hero' ? '18%' : '22%',
                fontSize: variant === 'hero' ? 200 : 90,
                color: 'rgba(255,255,255,0.09)',
              }}
            >
              {Array.from(L(series.title))[0]}
            </T>
          )}
          {showTitle && (
            <View style={styles.titleWrap}>
              <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} style={StyleSheet.absoluteFill} />
              <T
                v="h2"
                numberOfLines={2}
                style={{
                  fontSize: prefs.lang === 'hi' ? 18 : 17,
                  textShadowColor: 'rgba(0,0,0,0.5)',
                  textShadowRadius: 6,
                }}
              >
                {L(series.title)}
              </T>
            </View>
          )}
        </>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  ringWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', height: '80%' },
  titleWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 8, paddingTop: 24 },
});
