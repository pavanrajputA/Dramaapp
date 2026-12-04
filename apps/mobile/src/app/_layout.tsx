import { Mukta_400Regular, Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold } from '@expo-google-fonts/mukta';
import { Poppins_600SemiBold, Poppins_700Bold, useFonts } from '@expo-google-fonts/poppins';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from '@/components/ui';
import { AppProvider, useApp } from '@/state/AppState';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { ready, offline, t } = useApp();
  const insets = useSafeAreaInsets();
  const [fontsLoaded] = useFonts({
    Poppins_600SemiBold, Poppins_700Bold, Mukta_400Regular, Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold,
  });
  const loaded = ready && fontsLoaded;

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <View style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="series/[id]" />
      <Stack.Screen name="player/[id]" options={{ animation: 'fade' }} />
      <Stack.Screen
        name="paywall"
        options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }}
      />
      <Stack.Screen name="store" />
      <Stack.Screen name="success" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="tracking" />
      <Stack.Screen name="ad-reward" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
      <Stack.Screen name="otp" />
      <Stack.Screen name="delete-account" />
    </Stack>
    {offline && (
      <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 12, right: 12, top: insets.top + 4, padding: 10, borderRadius: 12, backgroundColor: '#3A2A12' }}>
        <T v="small" color={colors.coin} center>{t.offline}</T>
      </View>
    )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="light" />
        <RootStack />
      </AppProvider>
    </SafeAreaProvider>
  );
}
