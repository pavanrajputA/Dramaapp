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

test('sign-in: bad number shows an error; typing a number fills the field', async () => {
  const r = await renderRouter(APP, { initialUrl: '/sign-in' });
  await settle();
  fireEvent.press(r.getByText('Send code'));
  await settle();
  r.getByText('Enter a 10-digit mobile number');
  fireEvent.changeText(r.getByLabelText('Mobile number'), '98765 43210');
  await settle();
  expect(r.getByLabelText('Mobile number').props.value).toBe('98765 43210');
  // Send code → OTP is a navigation after an await, which the in-memory router doesn't run; checked on device.
});
