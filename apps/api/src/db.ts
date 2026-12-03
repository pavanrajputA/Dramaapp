import postgres, { type TransactionSql } from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set (Railway: add the Postgres reference variable to the api service).');

/** One shared pool. Railway's internal URL needs no SSL; the public proxy URL does. */
export const sql = postgres(url, {
  max: Number(process.env.DB_POOL_MAX ?? 10),
  ssl: url.includes('.proxy.rlwy.net') || process.env.DB_SSL === 'require' ? 'require' : false,
  onnotice: () => {},
  transform: { undefined: null },
});

export type Sql = typeof sql;
export type Tx = TransactionSql;
