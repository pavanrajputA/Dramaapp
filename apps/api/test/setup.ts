// Tests run against a real Postgres (local docker by default, or TEST_DATABASE_URL in CI).
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:dev@localhost:54329/drama_test';
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-1234';
process.env.OTP_DEV_CODE = '123456';
process.env.ALLOW_DEV_PURCHASES = '1';
process.env.ALLOW_DEV_ADS = '1';
process.env.ADMIN_EMAIL = 'admin@test.dev';
process.env.ADMIN_PASSWORD = 'pw';
