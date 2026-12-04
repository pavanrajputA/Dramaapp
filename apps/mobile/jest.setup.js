jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Screen tests run against the offline mock of the API (src/services/mockServer.ts).
// The real money rules are tested against Postgres in apps/api.
jest.mock('@/services/api', () => require('@/services/mockServer'));
