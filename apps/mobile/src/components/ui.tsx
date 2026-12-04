import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, View,
  type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useApp } from '@/state/AppState';
import { colors, fonts, TAP } from '@/theme';
import { Icon, type IconName } from './Icon';

// ---------- Text ----------

type Variant = 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'bodyBold' | 'small' | 'smallBold' | 'tiny' | 'button';
const VARIANTS: Record<Variant, { size: number; family: string; lh?: number }> = {
  h1: { size: 28, family: fonts.heading, lh: 1.2 },
  h2: { size: 22, family: fonts.heading, lh: 1.25 },
  h3: { size: 20, family: fonts.bodyBold },
  title: { size: 18, family: fonts.bodyBold },
  body: { size: 17, family: fonts.body, lh: 1.42 },
  bodyBold: { size: 17, family: fonts.bodyBold },
  small: { size: 15, family: fonts.body, lh: 1.35 },
  smallBold: { size: 15, family: fonts.bodySemi },
  tiny: { size: 13, family: fonts.body, lh: 1.35 },
  button: { size: 18, family: fonts.bodyBold },
};

type TProps = TextProps & { v?: Variant; color?: string; center?: boolean; style?: StyleProp<TextStyle> };

/** App text: applies fonts, colour and the user's text-size setting. */
export function T({ v = 'body', color = colors.text, center, style, ...rest }: TProps) {
  const { fs, prefs } = useApp();
  const spec = VARIANTS[v];
  // A fontSize/lineHeight passed in `style` is also scaled by the text-size setting,
  // and line height always follows the final size (otherwise Mukta glyphs sit off-centre).
  const { fontSize: customSize, lineHeight: customLh, ...restStyle } = StyleSheet.flatten(style) ?? {};
  const size = fs(customSize ?? spec.size);
  // Devanagari needs extra line height so matras (ि ी ें ्र) are not clipped at large sizes.
  const hi = prefs.lang === 'hi';
  const lh = (spec.lh ?? 1.3) + (hi ? 0.15 : 0);
  // Never go below a safe minimum, even when a screen passes its own lineHeight.
  const minLh = Math.ceil(size * (hi ? 1.5 : 1.22));
  const lineHeight = Math.max(minLh, customLh != null ? fs(customLh) : Math.round(size * lh));
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[{ fontFamily: spec.family, fontSize: size, lineHeight, color }, center && { textAlign: 'center' }, restStyle]}
    />
  );
}

// ---------- Coin ----------

export function CoinDot({ size = 24 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.coin, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.coinInk, fontFamily: fonts.bodyBold, fontSize: size * 0.58, lineHeight: size * 0.8 }}>C</Text>
    </View>
  );
}

/** Pill with the coin balance; tapping opens the store. */
export function BalancePill({ dark = true }: { dark?: boolean }) {
  const { wallet, t } = useApp();
  const n = wallet?.balance ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.common.balanceAria(n)}
      onPress={() => router.push('/store')}
      style={[styles.pill, { backgroundColor: dark ? colors.scrim : colors.surface }]}
      hitSlop={4}
    >
      <CoinDot />
      <T v="title">{n.toLocaleString('en-IN')}</T>
    </Pressable>
  );
}

// ---------- Buttons ----------

type BtnProps = Omit<PressableProps, 'style'> & {
  label: string;
  kind?: 'primary' | 'gold' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  height?: number;
};

export function Button({ label, kind = 'primary', icon, loading, disabled, style, height = 56, ...rest }: BtnProps) {
  const bg = { primary: colors.cta, gold: colors.coin, secondary: colors.surface2, ghost: 'transparent', danger: '#B3261E' }[kind];
  const fg = kind === 'gold' ? colors.coinInkDark : kind === 'ghost' ? colors.coin : colors.text;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      style={({ pressed }) => [
        styles.btn,
        { height, borderRadius: height / 2, backgroundColor: off && kind !== 'ghost' ? colors.surface2 : bg, opacity: pressed ? 0.85 : 1 },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={20} color={off ? colors.faint : fg} />}
          <T v="button" color={off ? colors.faint : fg} numberOfLines={1}>{label}</T>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, bg = colors.scrim, size = TAP }: { icon: IconName; label: string; onPress: () => void; bg?: string; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
    >
      <Icon name={icon} size={icon === 'close' ? 20 : 24} strokeWidth={2.4} />
    </Pressable>
  );
}

export function BackButton({ onPress, bg }: { onPress?: () => void; bg?: string }) {
  const { t } = useApp();
  return <IconButton icon="back" label={t.common.back} bg={bg} onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />;
}

/** Round button with a caption, used on the right side of video screens. */
export function RailButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress?: () => void; active?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ alignItems: 'center', gap: 4 }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: active ? colors.cta : colors.scrim, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} />
      </View>
      <T v="smallBold" style={{ fontSize: 14 }}>{label}</T>
    </Pressable>
  );
}

export function Chip({ label, onPress, active, dark }: { label: string; onPress?: () => void; active?: boolean; dark?: boolean }) {
  const content = (
    <View style={[styles.chip, { backgroundColor: active ? colors.text : dark ? colors.chip : colors.surface2 }]}>
      <T v="smallBold" color={active ? colors.bg : colors.text} style={{ fontSize: 14 }}>{label}</T>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress} hitSlop={8}>
      {content}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.line }} />;
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, height: TAP, paddingHorizontal: 16, borderRadius: 22 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.line },
});

/**
 * Full-screen loading / error state, so a screen never shows a blank or black page while
 * data comes from the server. `dark` = on black (player), otherwise the app background.
 */
export function ScreenState({ state, onRetry, message, dark }: {
  state: 'loading' | 'error' | 'missing';
  onRetry?: () => void;
  message?: string;
  dark?: boolean;
}) {
  const { t } = useApp();
  const text = message ?? (state === 'missing' ? t.common.notFound : t.common.error);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: dark ? '#000' : colors.bg }} accessibilityLiveRegion="polite">
      {state === 'loading' ? (
        <ActivityIndicator size="large" color={colors.cta} accessibilityLabel={t.common.loading} />
      ) : (
        <>
          <T center>{text}</T>
          {onRetry && <Button label={t.common.retry} onPress={onRetry} style={{ alignSelf: 'stretch' }} />}
        </>
      )}
    </View>
  );
}
