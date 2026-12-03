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

test('first launch: Episode 1 feed with welcome bonus', async () => {
  const r = await renderRouter(APP, { initialUrl: '/' });
  await settle();
  // The feed sizes its pages from onLayout, which the test renderer never fires on its own.
  fireEvent(r.getByTestId('feed-root'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 760 } } });
  await settle();
  r.getByText('Welcome! 50 free coins');
  expect(r.getAllByText('Mehendi Ke Raaz').length).toBeGreaterThan(0);
  expect((await api.getState()).wallet.balance).toBe(50);
});

