import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_REFERENCE_DESTINATION_ID, SEED_DESTINATIONS } from '../config/destinations';
import { createBackup, parseBackup } from '../domain/backup';
import { summarize } from '../domain/calc';
import { AppDatabase } from './db';
import { createRepo } from './repo';

let dbs: AppDatabase[] = [];
let counter = 0;
function openDb(name = `test-${++counter}`) {
  const db = new AppDatabase(name);
  dbs.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(dbs.map((d) => d.delete()));
  dbs = [];
});

const loss = { date: '2026-01-01', result: 'loss' as const, amountCents: 50000 };

describe('database v1', () => {
  it('seeds destinations and Tokyo as reference on first open', async () => {
    const db = openDb();
    expect(await db.destinations.count()).toBe(SEED_DESTINATIONS.length);
    expect((await db.settings.get('app'))?.referenceDestinationId).toBe(
      DEFAULT_REFERENCE_DESTINATION_ID,
    );
  });

  it('keeps data after closing and reopening (app update / reload)', async () => {
    const name = 'persist-test';
    const first = openDb(name);
    await createRepo(first).addRecord(loss);
    await first.destinations.delete('seed-macau');
    first.close();

    const second = openDb(name);
    expect(await second.records.count()).toBe(1);
    // populate 不會再次執行，使用者刪除的目的地不會被還原。
    expect(await second.destinations.get('seed-macau')).toBeUndefined();
  });
});

describe('repo', () => {
  it('adds, edits and deletes records with recalculated totals', async () => {
    const db = openDb();
    const repo = createRepo(db);
    const id = await repo.addRecord({ ...loss, note: '  ' }, 1000);
    const added = await db.records.get(id);
    expect(added?.note).toBeUndefined();

    await repo.updateRecord(id, { ...loss, result: 'win' }, 2000);
    const edited = await db.records.get(id);
    expect(edited).toMatchObject({ result: 'win', createdAt: 1000, updatedAt: 2000 });
    expect(summarize(await db.records.toArray()).netCents).toBe(50000);

    await repo.deleteRecord(id);
    expect(summarize(await db.records.toArray()).count).toBe(0);
  });

  it('round-trips a backup into another database', async () => {
    const source = createRepo(openDb());
    await source.addRecord(loss);
    const file = JSON.parse(JSON.stringify(createBackup(await source.readBackupData())));
    const parsed = parseBackup(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const targetDb = openDb();
    await createRepo(targetDb).replaceAll(parsed.data);
    expect(await targetDb.records.count()).toBe(1);
    expect(await targetDb.destinations.count()).toBe(SEED_DESTINATIONS.length);
  });

  it('keeps existing data when a restore fails midway', async () => {
    const db = openDb();
    const repo = createRepo(db);
    await repo.addRecord(loss);
    const before = await db.records.toArray();
    const duplicate = { ...before[0], id: 'dup' } as (typeof before)[number];

    await expect(
      repo.replaceAll({ records: [duplicate, duplicate], destinations: [] }),
    ).rejects.toThrow();
    expect(await db.records.toArray()).toEqual(before);
    expect(await db.destinations.count()).toBe(SEED_DESTINATIONS.length);
  });
});
