import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { Button, CoinDot, IconButton, T } from '@/components/ui';
import type { User } from '@/data/types';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors, fonts } from '@/theme';

/** Brief #10: Apple / Google / phone sign-in; the guest wallet merges into the account. */
export default function SignInScreen() {
  const { t, wallet, setUser, fs } = useApp();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState<User['provider'] | null>(null);
  const [error, setError] = useState('');
  const digits = phone.replace(/\D/g, '');

  // TODO(auth): expo-apple-authentication / Google sign-in once the client's OAuth apps exist.
  // Until then we say so instead of faking a login.
  const social = (_provider: 'apple' | 'google') => setError(t.signIn.soon);

  const sendCode = async () => {
    if (digits.length !== 10) return setError(t.signIn.invalid);
    setError('');
    setBusy('phone');
    try {
      await api.sendOtp(`+91${digits}`);
    } catch {
      setBusy(null);
      return setError(t.common.error);
    }
    setBusy(null);
    router.push({ pathname: '/otp', params: { phone: digits } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 8, paddingBottom: insets.bottom + 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <IconButton icon="close" label={t.common.close} bg={colors.surface} onPress={() => router.back()} />
        <T v="h1" accessibilityRole="header" style={{ marginTop: 8 }}>{t.signIn.title}</T>
        <T v="body" color={colors.textSoft}>{t.signIn.intro}</T>

        <View style={{ padding: 16, borderRadius: 18, backgroundColor: colors.surface, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <CoinDot />
            <T v="bodyBold">{t.signIn.coins(wallet?.balance ?? 0)}</T>
          </View>
          {(wallet?.unlocked.length ?? 0) > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="lock" size={22} color={colors.success} />
              <T v="bodyBold">{t.signIn.unlocked(wallet!.unlocked.length)}</T>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="resume" size={22} color={colors.success} />
            <T v="bodyBold">{t.signIn.progress}</T>
          </View>
        </View>

        {Platform.OS === 'ios' && (
          <SocialButton icon="apple" label={t.signIn.apple} bg="#FFFFFF" fg="#000000" loading={busy === 'apple'} onPress={() => social('apple')} />
        )}
        <SocialButton icon="google" label={t.signIn.google} bg={colors.surface2} fg={colors.text} loading={busy === 'google'} onPress={() => social('google')} />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
          <T v="small" color={colors.muted}>{t.signIn.or}</T>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
        </View>

        <T v="bodyBold">{t.signIn.mobile}</T>
        <View style={{ flexDirection: 'row', height: 56, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: error ? colors.danger : colors.lineStrong, alignItems: 'center', overflow: 'hidden' }}>
          <View style={{ paddingHorizontal: 16, height: '100%', justifyContent: 'center', borderRightWidth: 1, borderRightColor: colors.lineStrong }}>
            <T v="title">+91</T>
          </View>
          <TextInput
            value={phone}
            onChangeText={(v) => setPhone(v.replace(/[^\d ]/g, '').slice(0, 11))}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            placeholder="98765 43210"
            placeholderTextColor={colors.faint}
            accessibilityLabel={t.signIn.mobile}
            style={{ flex: 1, paddingHorizontal: 16, color: colors.text, fontFamily: fonts.bodyBold, fontSize: fs(20), letterSpacing: 1 }}
          />
        </View>
        {!!error && <T v="small" color={colors.danger}>{error}</T>}
        <Button label={t.signIn.send} loading={busy === 'phone'} onPress={sendCode} />
        <Button kind="ghost" height={44} label={t.signIn.notNow} onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SocialButton({ icon, label, bg, fg, loading, onPress }: { icon: IconName; label: string; bg: string; fg: string; loading: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => ({ height: 56, borderRadius: 28, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: pressed || loading ? 0.8 : 1 })}
    >
      <Icon name={icon} size={22} color={fg} />
      <T v="button" color={fg}>{label}</T>
    </Pressable>
  );
}
