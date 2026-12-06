import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from '../domain/backup';
import { summarize } from '../domain/calc';
import { rec } from '../domain/testFixtures';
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

describe('database', () => {
  it('starts a new install with no destinations or records and not onboarded', async () => {
    const db = openDb();
    expect(await db.destinations.count()).toBe(0);
    expect(await db.records.count()).toBe(0);
    expect((await db.settings.get('app'))?.onboardedAt).toBeUndefined();
  });

  it('migrates v1 data to v2 without loss and skips onboarding for existing users', async () => {
    const name = `migrate-${++counter}`;
    const v1 = new Dexie(name);
    v1.version(1).stores({ records: 'id, date', destinations: 'id', settings: 'key' });
    await v1.table('records').add(rec('2026-01-01', 'loss', 50000));
    await v1
      .table('destinations')
      .add({ id: 'seed-tokyo', name: '東京', days: 6, budgetCents: 800000 });
    await v1.table('settings').add({ key: 'app', referenceDestinationId: 'seed-tokyo' });
    v1.close();

    const v2 = openDb(name);
    expect(v2.verno).toBe(2);
    expect(await v2.records.count()).toBe(1);
    expect(await v2.destinations.get('seed-tokyo')).toMatchObject({ budgetCents: 800000 });
    const settings = await v2.settings.get('app');
    expect(settings?.referenceDestinationId).toBe('seed-tokyo');
    expect(settings?.onboardedAt).toEqual(expect.any(Number));
  });

  it('keeps data after closing and reopening (app update / reload)', async () => {
    const name = 'persist-test';
    const first = openDb(name);
    await createRepo(first).addRecord(loss);
    first.close();
    const second = openDb(name);
    expect(await second.records.count()).toBe(1);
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
    await source.saveDestination({ name: '澳門', budgetCents: 150000 }, 'macau');
    await source.updateSettings({ nickname: '阿明', referenceDestinationId: 'macau' });
    const file = JSON.parse(JSON.stringify(createBackup(await source.readBackupData())));
    const parsed = parseBackup(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const targetDb = openDb();
    await createRepo(targetDb).replaceAll(parsed.data);
    expect(await targetDb.records.count()).toBe(1);
    expect(await targetDb.destinations.get('macau')).toEqual({
      id: 'macau',
      name: '澳門',
      budgetCents: 150000,
    });
    const settings = await targetDb.settings.get('app');
    expect(settings).toMatchObject({ nickname: '阿明', referenceDestinationId: 'macau' });
    expect(settings?.onboardedAt).toEqual(expect.any(Number));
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
  });
});
