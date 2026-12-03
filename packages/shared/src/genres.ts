import type { Genre, Localized } from './types';

export const GENRE_LABELS: Record<Genre, Localized> = {
  family: { en: 'Family', hi: 'परिवार' },
  romance: { en: 'Romance', hi: 'रोमांस' },
  revenge: { en: 'Revenge', hi: 'बदला' },
  wedding: { en: 'Wedding', hi: 'शादी' },
  drama: { en: 'Drama', hi: 'ड्रामा' },
};
