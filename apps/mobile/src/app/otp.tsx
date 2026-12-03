import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, TextInput, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, Button, T } from '@/components/ui';
import * as api from '@/services/api';
import { useApp } from '@/state/AppState';
import { colors, fonts } from '@/theme';

const LEN = 6;
const RESEND_SEC = 30;

export default function OtpScreen() {
  const { phone = '' } = useLocalSearchParams<{ phone: string }>();
  const { t, setUser, fs } = useApp();
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [left, setLeft] = useState(RESEND_SEC);
  const input = useRef<TextInputInstance>(null);
  // Non-breaking spaces keep the number on one line.
  const pretty = `+91\u00A0${phone.slice(0, 5)}\u00A0${phone.slice(5)}`;

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const verify = async (c = code) => {
    setBusy(true);
    setError('');
    try {
      setUser(await api.verifyOtp(`+91${phone}`, c));
      // Close both OTP and sign-in.
      router.dismiss(2);
    } catch {
      setError(t.otp.bad);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1, padding: 16, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20, gap: 14 }}>
        <BackButton bg={colors.surface} />
        <T v="h1" accessibilityRole="header" style={{ marginTop: 8 }}>{t.otp.title}</T>
        <T v="body" color={colors.textSoft}>
          {t.otp.sent} <T v="bodyBold">{pretty}</T>
        </T>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
          <T v="bodyBold" color={colors.coin} style={{ fontSize: 16 }}>{t.otp.change}</T>
        </Pressable>

        {/* One hidden input drives six boxes, so SMS autofill and paste both work. */}
        <Pressable onPress={() => input.current?.focus()} style={{ flexDirection: 'row', gap: 8 }} accessibilityLabel={t.otp.title}>
          {Array.from({ length: LEN }, (_, i) => {
            const focusedBox = i === Math.min(code.length, LEN - 1);
            return (
              <View key={i} style={{ flex: 1, height: 64, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: focusedBox ? 2 : 1, borderColor: error ? colors.danger : focusedBox ? colors.coin : colors.lineStrong }}>
                <T v="h2" style={{ fontFamily: 'Mukta_700Bold', fontSize: 28 }}>{code[i] ?? ''}</T>
              </View>
            );
          })}
        </Pressable>
        <TextInput
          ref={input}
          value={code}
          onChangeText={(v) => {
            const c = v.replace(/\D/g, '').slice(0, LEN);
            setCode(c);
            if (c.length === LEN) verify(c);
          }}
          autoFocus
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={LEN}
          style={{ position: 'absolute', opacity: 0, height: 1, width: 1, fontFamily: fonts.body, fontSize: fs(16) }}
        />
        {!!error && <T v="small" color={colors.danger}>{error}</T>}

        {left > 0 ? (
          <T v="small" color={colors.muted}>{t.otp.resendIn} <T v="smallBold" color={colors.text}>0:{String(left).padStart(2, '0')}</T></T>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => { api.sendOtp(`+91${phone}`); setLeft(RESEND_SEC); }} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
            <T v="bodyBold" color={colors.coin}>{t.otp.resend}</T>
          </Pressable>
        )}

        <View style={{ marginTop: 'auto', gap: 10 }}>
          <Button label={t.otp.verify} loading={busy} disabled={code.length !== LEN} onPress={() => verify()} />
          <T v="tiny" center color={colors.faint}>{t.otp.note}</T>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
