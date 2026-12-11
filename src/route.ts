import { useSyncExternalStore } from 'react';

export const ROUTES = [
  'dashboard',
  'trips',
  'game',
  'game/quick',
  'game/new',
  'game/table',
  'game/settle',
  'log',
  'log/new',
  'settings',
] as const;
export type Route = (typeof ROUTES)[number];

/** 舊版網址轉到合併後的「飛行紀錄」。 */
const LEGACY: Record<string, Route> = { records: 'log', stats: 'log' };

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  const legacy = LEGACY[hash];
  if (legacy) return legacy;
  return (ROUTES as readonly string[]).includes(hash) ? (hash as Route) : 'dashboard';
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, readRoute);
}

export function href(route: Route): string {
  return route === 'dashboard' ? '#/' : `#/${route}`;
}

export function navigate(route: Route): void {
  window.location.hash = href(route);
}
