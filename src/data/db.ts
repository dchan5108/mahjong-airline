import Dexie, { type EntityTable } from 'dexie';
import { APP_ID } from '../config/app';
import type { Game } from '../domain/mahjong/game';
import type { Destination, MahjongRecord, Settings } from '../domain/types';

const STORES = { records: 'id, date', destinations: 'id', settings: 'key' };
/** v3：新增四人牌局。每局紀錄存在 game 入面，不另開 table。 */
const STORES_V3 = { ...STORES, games: 'id, status' };
/** v4：紀錄加 source.gameId 索引（牌局寫入飛行紀錄，防止重複）。 */
const STORES_V4 = { ...STORES_V3, records: 'id, date, source.gameId' };

/**
 * IndexedDB schema。
 * 修改結構時：新增 this.version(N + 1)...upgrade(...)，不可改動舊版本定義，
 * 並加入 migration 測試。步驟見 ARCHITECTURE.md。
 */
export class AppDatabase extends Dexie {
  records!: EntityTable<MahjongRecord, 'id'>;
  destinations!: EntityTable<Destination, 'id'>;
  settings!: EntityTable<Settings, 'key'>;
  games!: EntityTable<Game, 'id'>;

  constructor(name: string = APP_ID) {
    super(name);
    this.version(1).stores(STORES);
    // v2：加入首次登記。已安裝的使用者標記為已登記，避免更新後被迫重新設定。
    this.version(2)
      .stores(STORES)
      .upgrade(async (tx) => {
        const settings = tx.table<Settings, string>('settings');
        const current = await settings.get('app');
        await settings.put({ ...(current ?? { key: 'app' }), onboardedAt: Date.now() });
      });
    // v3：只新增 games table，不改動現有資料，無需 upgrade。
    this.version(3).stores(STORES_V3);
    // v4：只新增索引；舊紀錄沒有 source，無需 upgrade。
    this.version(4).stores(STORES_V4);
    // 只在全新安裝時執行（不會加入任何目的地或紀錄）。
    this.on('populate', (tx) => {
      tx.table('settings').add({ key: 'app' } satisfies Settings);
    });
  }
}

export const db = new AppDatabase();
