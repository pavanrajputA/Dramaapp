// Picks which app a Railway service runs, then runs `npm run <build|start>` for it.
// Order: APP variable → "api" if the service has DATABASE_URL → "web".
import { spawnSync } from 'node:child_process';

const task = process.argv[2]; // "build" | "start"
const app = process.env.APP || (process.env.DATABASE_URL ? 'api' : 'web');
if (!['web', 'admin', 'api'].includes(app)) {
  console.error(`Unknown APP "${app}" (use web, admin or api)`);
  process.exit(1);
}
console.log(`[railway] ${task} → @drama/${app}`);
const r = spawnSync('npm', ['run', task, '-w', `@drama/${app}`], { stdio: 'inherit', shell: false });
process.exit(r.status ?? 1);
