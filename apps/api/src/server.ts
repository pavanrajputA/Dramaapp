import { serve } from '@hono/node-server';
import { app } from './app.js';
import { sql } from './db.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';

// Migrations are idempotent; running them on boot keeps Railway deploys one-step.
await migrate();
if (process.env.SEED_DEMO === '1') await seed();

const port = Number(process.env.PORT ?? 4000);
// Listen on all IPv4 interfaces like Next.js does; Railway's proxy connects over IPv4.
const hostname = process.env.HOST ?? '0.0.0.0';
const server = serve({ fetch: app.fetch, port, hostname }, (info) => console.log(`api listening on ${hostname}:${info.port}`));

const stop = async () => {
  server.close();
  await sql.end({ timeout: 5 });
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
