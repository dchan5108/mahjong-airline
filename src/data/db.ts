import Dexie, { type EntityTable } from 'dexie';
import { APP_ID } from '../config/app';
import { DEFAULT_REFERENCE_DESTINATION_ID, SEED_DESTINATIONS } from '../config/destinations';
import type { Destination, MahjongRecord, Settings } from '../domain/types';

/**
 * IndexedDB schema。
 * 修改結構時：新增 this.version(N + 1).stores(...).upgrade(...)，不可改動舊版本定義，
 * 並加入 migration 測試。步驟見 ARCHITECTURE.md。
 */
export class AppDatabase extends Dexie {
  records!: EntityTable<MahjongRecord, 'id'>;
  destinations!: EntityTable<Destination, 'id'>;
  settings!: EntityTable<Settings, 'key'>;

  constructor(name: string = APP_ID) {
    super(name);
    this.version(1).stores({
      records: 'id, date',
      destinations: 'id',
      settings: 'key',
    });
    // 只在資料庫首次建立時執行。
    this.on('populate', (tx) => {
      tx.table('destinations').bulkAdd([...SEED_DESTINATIONS]);
      tx.table('settings').add({
        key: 'app',
        referenceDestinationId: DEFAULT_REFERENCE_DESTINATION_ID,
      } satisfies Settings);
    });
  }
}

export const db = new AppDatabase();
