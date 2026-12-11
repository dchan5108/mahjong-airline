import { useLiveQuery } from 'dexie-react-hooks';
import type { Game } from '../domain/mahjong/game';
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

/** 已結束的牌局，最新在前（過往牌局清單）。 */
export function useFinishedGames(): Game[] | undefined {
  return useLiveQuery(async () => {
    const games = await db.games.where('status').equals('finished').toArray();
    return games.sort((a, b) => (b.finishedAt ?? b.updatedAt) - (a.finishedAt ?? a.updatedAt));
  }, []);
}

/** 已寫入飛行紀錄的牌局 ID（由紀錄的 source 推算，不另外儲存）。 */
export function useLedgerGameIds(): Set<string> | undefined {
  return useLiveQuery(async () => {
    const records = await db.records.orderBy('source.gameId').toArray();
    return new Set(records.flatMap((r) => (r.source ? [r.source.gameId] : [])));
  }, []);
}

/** 進行中的牌局；沒有則為 null，載入中為 undefined。 */
export function useActiveGame(): Game | null | undefined {
  return useLiveQuery(
    async () => (await db.games.where('status').equals('active').first()) ?? null,
    [],
  );
}
