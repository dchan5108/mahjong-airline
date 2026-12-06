import type { BackupData } from '../domain/backup';
import type { Destination, MahjongRecord, Settings } from '../domain/types';
import { type AppDatabase, db as defaultDb } from './db';

/** 所有寫入 IndexedDB 的操作集中於此。驗證由呼叫者（表單／backup parser）負責。 */

export type RecordInput = Pick<MahjongRecord, 'date' | 'result' | 'amountCents' | 'note'>;
export type DestinationInput = Omit<Destination, 'id'>;

const SETTINGS_KEY = 'app';

function cleanNote(note: string | undefined): { note?: string } {
  const trimmed = note?.trim();
  return trimmed ? { note: trimmed } : {};
}

export function createRepo(db: AppDatabase = defaultDb) {
  return {
    async addRecord(input: RecordInput, now = Date.now()): Promise<string> {
      const id = crypto.randomUUID();
      const { note, ...rest } = input;
      await db.records.add({ id, ...rest, ...cleanNote(note), createdAt: now, updatedAt: now });
      return id;
    },

    async updateRecord(id: string, input: RecordInput, now = Date.now()): Promise<void> {
      await db.transaction('rw', db.records, async () => {
        const existing = await db.records.get(id);
        if (!existing) throw new Error('紀錄已不存在');
        const { note, ...rest } = input;
        await db.records.put({
          id,
          ...rest,
          ...cleanNote(note),
          createdAt: existing.createdAt,
          updatedAt: now,
        });
      });
    },

    deleteRecord(id: string): Promise<void> {
      return db.records.delete(id);
    },

    async saveDestination(input: DestinationInput, id?: string): Promise<string> {
      const destinationId = id ?? crypto.randomUUID();
      const { airportCode, days, ...rest } = input;
      await db.destinations.put({
        id: destinationId,
        ...rest,
        ...(airportCode ? { airportCode } : {}),
        ...(days ? { days } : {}),
      });
      return destinationId;
    },

    deleteDestination(id: string): Promise<void> {
      // 參考目的地被刪除時，calc.resolveReferenceDestination 會自動 fallback。
      return db.destinations.delete(id);
    },

    async updateSettings(patch: Partial<Omit<Settings, 'key'>>): Promise<void> {
      await db.transaction('rw', db.settings, async () => {
        const current = (await db.settings.get(SETTINGS_KEY)) ?? { key: SETTINGS_KEY };
        await db.settings.put({ ...current, ...patch, key: SETTINGS_KEY });
      });
    },

    async readBackupData(): Promise<BackupData> {
      return db.transaction('r', db.records, db.destinations, db.settings, async () => {
        const [records, destinations, settings] = await Promise.all([
          db.records.toArray(),
          db.destinations.toArray(),
          db.settings.get(SETTINGS_KEY),
        ]);
        const ref = settings?.referenceDestinationId;
        const nickname = settings?.nickname;
        return {
          records,
          destinations,
          ...(ref ? { referenceDestinationId: ref } : {}),
          ...(nickname ? { nickname } : {}),
        };
      });
    },

    /** 以已驗證的備份覆蓋全部資料。單一 transaction：任何一步失敗都會 rollback。 */
    async replaceAll(data: BackupData): Promise<void> {
      await db.transaction('rw', db.records, db.destinations, db.settings, async () => {
        const current = await db.settings.get(SETTINGS_KEY);
        await Promise.all([db.records.clear(), db.destinations.clear()]);
        await db.records.bulkAdd(data.records);
        await db.destinations.bulkAdd(data.destinations);
        // 已還原資料即視為已登記。
        const next: Settings = {
          key: SETTINGS_KEY,
          onboardedAt: current?.onboardedAt ?? Date.now(),
        };
        if (data.referenceDestinationId) next.referenceDestinationId = data.referenceDestinationId;
        if (data.nickname) next.nickname = data.nickname;
        if (current?.lastBackupAt) next.lastBackupAt = current.lastBackupAt;
        await db.settings.put(next);
      });
    },
  };
}

export const repo = createRepo();
