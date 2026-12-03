export type Lang = 'en' | 'hi';

/** Text shown in both languages. API will return these fields per locale. */
export type Localized = { en: string; hi: string };

export type Genre = 'family' | 'romance' | 'revenge' | 'wedding' | 'drama';

export type Series = {
  id: string;
  title: Localized;
  hook: Localized;
  genres: Genre[];
  episodeCount: number;
  freeEpisodes: number; // brief: first 10 free
  coinPrice: number; // coins per locked episode
  posterColor: string; // placeholder until posters arrive
  posterUrl?: string | null;
  trailerUrl?: string | null;
  isNew?: boolean;
  trendingRank?: number;
};

export type Episode = {
  id: string;
  seriesId: string;
  number: number;
  title: Localized;
  durationSec: number;
  /** Signed, short-lived URL from the backend. null while locked. */
  videoUrl: string | null;
};

export type CoinPack = { id: string; coins: number; priceLabel: string; productId: string };
export type VipPlan = { id: 'vip_weekly' | 'vip_monthly'; period: 'week' | 'month'; priceLabel: string; productId: string };

export type FeedItem = { kind: 'episode1' | 'trailer'; series: Series };

export type User = { id: string; name: string; phone?: string; provider: 'apple' | 'google' | 'phone' };

export type Progress = { seriesId: string; episode: number; positionSec: number; updatedAt: number };
