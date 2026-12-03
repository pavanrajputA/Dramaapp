import { router } from 'expo-router';

/** Go (back) to the player at an episode, closing paywall/store/success screens on top of it. */
export function goToEpisode(seriesId: string, ep: number) {
  router.dismissTo({ pathname: '/player/[id]', params: { id: seriesId, ep: String(ep) } });
}

export function openPaywall(seriesId: string, ep: number) {
  router.push({ pathname: '/paywall', params: { id: seriesId, ep: String(ep) } });
}

export function formatTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
