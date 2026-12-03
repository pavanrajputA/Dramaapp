/**
 * Money rules shared by every client. The server is the source of truth;
 * clients use these only to show prices and lock icons.
 */
import { ECONOMY } from './catalog';
import type { Series } from './types';

export const episodeId = (seriesId: string, n: number) => `${seriesId}-ep${n}`;

/** Anything that knows whether the viewer is VIP and which episodes they own. */
export type Entitlements = { vipPlan: string | null; unlocked: string[] };

export function isEpisodeOpen(ent: Entitlements, series: Series, n: number) {
  return n <= series.freeEpisodes || !!ent.vipPlan || ent.unlocked.includes(episodeId(series.id, n));
}

/** "Next 10" bundle price (10% off). */
export function bundlePrice(series: Series) {
  return Math.round(series.coinPrice * ECONOMY.bundleSize * (1 - ECONOMY.bundleDiscount));
}
