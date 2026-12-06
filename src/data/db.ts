import Dexie, { type EntityTable } from 'dexie';
import { APP_ID } from '../config/app';
import type { Destination, MahjongRecord, Settings } from '../domain/types';

const STORES = { records: 'id, date', destinations: 'id', settings: 'key' };

/**
 * IndexedDB schema。
 * 修改結構時：新增 this.version(N + 1)...upgrade(...)，不可改動舊版本定義，
 * 並加入 migration 測試。步驟見 ARCHITECTURE.md。
 */
export class AppDatabase extends Dexie {
  records!: EntityTable<MahjongRecord, 'id'>;
  destinations!: EntityTable<Destination, 'id'>;
  settings!: EntityTable<Settings, 'key'>;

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
    // 只在全新安裝時執行（不會加入任何目的地或紀錄）。
    this.on('populate', (tx) => {
      tx.table('settings').add({ key: 'app' } satisfies Settings);
    });
  }
}

export const db = new AppDatabase();
