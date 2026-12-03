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

test('paywall: unlock with enough coins charges 60 and goes to the player', async () => {
  await seedCoins('coins_300');
  const r = await renderRouter(APP, { initialUrl: `/paywall?id=${S}&ep=11` });
  await settle();
  r.getByText('Unlock this episode · 60 coins');
  fireEvent.press(r.getByText('Unlock this episode · 60 coins'));
  await settle();
  expect(r.getPathname()).toBe(`/player/${S}`);
  const { wallet } = await api.getState();
  expect(wallet.balance).toBe(240);
  expect(wallet.unlocked).toContain(`${S}-ep11`);
});

