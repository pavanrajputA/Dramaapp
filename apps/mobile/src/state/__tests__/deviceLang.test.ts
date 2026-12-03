import { getLocales } from 'expo-localization';
import { deviceLang } from '../AppState';

jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));
const mocked = getLocales as jest.Mock;

test.each([
  ['hi', 'hi'],
  ['en', 'en'],
  ['mr', 'en'], // Marathi, Tamil etc. → English (only EN/HI are translated)
  [null, 'en'],
])('phone language %s → app starts in %s', (code, expected) => {
  mocked.mockReturnValue([{ languageCode: code }]);
  expect(deviceLang()).toBe(expected);
});

test('falls back to English if the locale lookup fails', () => {
  mocked.mockImplementation(() => {
    throw new Error('no native module');
  });
  expect(deviceLang()).toBe('en');
});
