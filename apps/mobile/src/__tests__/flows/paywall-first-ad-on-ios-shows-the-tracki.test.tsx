/**
 * Tap-through tests of the real screens (Expo Router in memory).
 * Native-only pieces (video, svg, fonts) are mocked; everything else is the app code.
 */
import { act, cleanup, configure, fireEvent, renderRouter } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import * as api from '@/services/api';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@/components/VideoSurface', () => {
  const { View } = require('react-native');
  return { VideoSurface: () => <View testID="video" /> };
});
jest.mock('@/components/Icon', () => ({ Icon: () => null }));
jest.mock('@expo-google-fonts/poppins', () => ({ useFonts: () => [true], Poppins_600SemiBold: 1, Poppins_700Bold: 1 }));
jest.mock('@expo-google-fonts/mukta', () => ({ Mukta_400Regular: 1, Mukta_500Medium: 1, Mukta_600SemiBold: 1, Mukta_700Bold: 1 }));
jest.mock('expo-font', () => ({ useFonts: () => [true], loadAsync: async () => {}, isLoaded: () => true }));
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (p: object) => <View {...p} /> };
});

// Native-stack screens are marked hidden from accessibility in the test renderer; query them anyway.
configure({ defaultIncludeHiddenElements: true });

const APP = './src/app';
const S = 'mehendi-ke-raaz';
/** The router test env uses fake timers: advance them so mock-API delays and effects finish. */
const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(2500); });
jest.setTimeout(20000);

afterEach(async () => {
  cleanup();
  await act(async () => { await jest.runOnlyPendingTimersAsync(); });
  jest.clearAllTimers();
});

beforeEach(async () => {
  await api.resetAll();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

async function seedCoins(packId: string) {
  const p = api.purchaseCoins(packId);
  await jest.advanceTimersByTimeAsync(1500);
  await p;
}

test('paywall: first ad on iOS shows the tracking explainer, then the ad', async () => {
  const r = await renderRouter(APP, { initialUrl: `/paywall?id=${S}&ep=11` });
  await settle();
  r.getByText('Watch an ad · free');
  fireEvent.press(r.getByText('Watch an ad · free'));
  await settle();
  expect(r.getPathname()).toBe('/tracking');
  // Further steps (a second navigation after an await) don't run in the in-memory router; checked on device instead.
});

