import { useLiveQuery } from 'dexie-react-hooks';
import type { Destination, MahjongRecord, Settings } from '../domain/types';
import { db } from './db';

/**
 * IndexedDB 即時查詢：資料一改，所有使用中的頁面自動重新計算。
 * 載入中回傳 undefined。
 */
export function useRecords(): MahjongRecord[] | undefined {
  return useLiveQuery(() => db.records.toArray(), []);
}

export function useDestinations(): Destination[] | undefined {
  return useLiveQuery(() => db.destinations.toArray(), []);
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(async () => (await db.settings.get('app')) ?? { key: 'app' as const }, []);
}
