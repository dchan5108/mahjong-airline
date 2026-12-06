import { useSyncExternalStore } from 'react';

export const ROUTES = ['dashboard', 'records', 'trips', 'stats', 'settings'] as const;
export type Route = (typeof ROUTES)[number];

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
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
