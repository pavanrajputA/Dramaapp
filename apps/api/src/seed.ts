/** Loads the shared demo catalog (8 series + episodes) into the database. Idempotent. */
import { SERIES, buildEpisodes } from '@drama/shared';
import { fileURLToPath } from 'node:url';
import { sql } from './db.js';

export async function seed(log = console.log) {
  await sql.begin(async (tx) => {
    for (const [i, s] of SERIES.entries()) {
      await tx`
        insert into series (id, title_en, title_hi, hook_en, hook_hi, genres, free_episodes, coin_price,
                            poster_color, trailer_url, status, featured, is_new, trending_rank)
        values (${s.id}, ${s.title.en}, ${s.title.hi}, ${s.hook.en}, ${s.hook.hi}, ${s.genres}, ${s.freeEpisodes},
                ${s.coinPrice}, ${s.posterColor}, ${s.trailerUrl ?? null}, 'live', ${i === 0}, ${!!s.isNew}, ${s.trendingRank ?? null})
        on conflict (id) do nothing`;
      const eps = buildEpisodes(s).map((e) => ({
        id: e.id, series_id: s.id, number: e.number, title_en: e.title.en, title_hi: e.title.hi,
        duration_sec: e.durationSec, mux_status: 'ready', video_url: e.videoUrl,
      }));
      await tx`insert into episodes ${tx(eps)} on conflict (id) do nothing`;
    }
  });
  log(`seeded ${SERIES.length} series`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  seed()
    .then(() => sql.end())
    .catch(async (e) => {
      console.error(e);
      await sql.end();
      process.exit(1);
    });
}
