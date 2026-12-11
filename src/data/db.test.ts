import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { HK_DEFAULTS } from '../config/mahjong/hk';
import { createBackup, parseBackup } from '../domain/backup';
import { summarize } from '../domain/calc';
import { type Game, type GameRules, type Players, replay } from '../domain/mahjong/game';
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

  it('migrates v2 data to v3 without loss and adds an empty games table', async () => {
    const name = `migrate-v3-${++counter}`;
    const v2 = new Dexie(name);
    const stores = { records: 'id, date', destinations: 'id', settings: 'key' };
    v2.version(1).stores(stores);
    v2.version(2).stores(stores);
    await v2.table('records').add(rec('2026-01-01', 'loss', 50000));
    await v2.table('settings').add({ key: 'app', nickname: '阿明', onboardedAt: 1 });
    v2.close();

    const v3 = openDb(name);
    expect(v3.verno).toBe(4);
    expect(await v3.records.count()).toBe(1);
    expect(await v3.settings.get('app')).toMatchObject({ nickname: '阿明', onboardedAt: 1 });
    expect(await v3.games.count()).toBe(0);
  });

  it('migrates v3 to v4: keeps games and records, adds the source index', async () => {
    const name = `migrate-v4-${++counter}`;
    const v3 = new Dexie(name);
    const stores = { records: 'id, date', destinations: 'id', settings: 'key' };
    v3.version(1).stores(stores);
    v3.version(2).stores(stores);
    v3.version(3).stores({ ...stores, games: 'id, status' });
    await v3.table('records').add(rec('2026-01-01', 'loss', 50000));
    await v3.table('games').add({ id: 'g-old', status: 'finished' });
    v3.close();

    const v4 = openDb(name);
    expect(v4.verno).toBe(4);
    expect(await v4.records.count()).toBe(1);
    expect(await v4.games.get('g-old')).toMatchObject({ status: 'finished' });
    expect(await v4.records.where('source.gameId').equals('g-old').count()).toBe(0);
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
    expect(v2.verno).toBe(4);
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

const hkRules: GameRules = {
  variant: 'hk',
  currency: 'HKD',
  stake: 'five-one',
  hk: { ...HK_DEFAULTS, unitMinor: 100 },
};
const newGame = {
  rules: hkRules,
  players: ['甲', '乙', '丙', '丁'] as Players,
  me: 3 as const,
  initialDealer: 0 as const,
};

describe('games', () => {
  it('creates a game, records rounds, undoes and finishes', async () => {
    const db = openDb();
    const repo = createRepo(db);
    const id = await repo.createGame(newGame, 1000);
    expect((await db.settings.get('app'))?.lastGame).toMatchObject({ me: 3 });

    const r = await repo.addRound(id, {
      kind: 'win',
      winner: 1,
      selfDraw: false,
      discarder: 3,
      points: 3,
    });
    expect(r.ok).toBe(true);
    await repo.addRound(id, { kind: 'draw' });
    let game = await db.games.get(id);
    expect(game?.rounds).toHaveLength(2);
    expect(replay(game as Game).scores).toEqual([0, 1600, 0, -1600]);

    await repo.undoLastRound(id);
    game = await db.games.get(id);
    expect(game?.rounds).toHaveLength(1);

    await repo.finishGame(id, 5000);
    expect(await db.games.get(id)).toMatchObject({ status: 'finished', finishedAt: 5000 });
    await expect(repo.addRound(id, { kind: 'draw' })).rejects.toThrow();
  });

  it('renames players without touching rounds', async () => {
    const db = openDb();
    const repo = createRepo(db);
    const id = await repo.createGame(newGame);
    await repo.addRound(id, { kind: 'draw' });
    await repo.renamePlayers(id, [' Amy ', 'B', 'C', 'D']);
    const game = await db.games.get(id);
    expect(game?.players).toEqual(['Amy', 'B', 'C', 'D']);
    expect(game?.rounds).toHaveLength(1);
    await expect(repo.renamePlayers(id, ['', 'B', 'C', 'D'])).rejects.toThrow();
  });

  it('rejects invalid rounds without saving', async () => {
    const db = openDb();
    const repo = createRepo(db);
    const id = await repo.createGame(newGame);
    const r = await repo.addRound(id, { kind: 'win', winner: 1, selfDraw: true, points: 1 });
    expect(r).toEqual({ ok: false, error: 'belowMinFan' });
    expect((await db.games.get(id))?.rounds).toHaveLength(0);
  });

  it('keeps only one active game', async () => {
    const db = openDb();
    const repo = createRepo(db);
    const first = await repo.createGame(newGame);
    const second = await repo.createGame(newGame);
    expect((await db.games.get(first))?.status).toBe('finished');
    expect((await db.games.get(second))?.status).toBe('active');
  });

  it('includes games in backup and restore', async () => {
    const source = createRepo(openDb());
    const id = await source.createGame(newGame);
    await source.addRound(id, { kind: 'win', winner: 0, selfDraw: true, points: 4 });
    const file = JSON.parse(JSON.stringify(createBackup(await source.readBackupData())));
    expect(file.formatVersion).toBe(2);
    const parsed = parseBackup(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const targetDb = openDb();
    await createRepo(targetDb).replaceAll(parsed.data);
    const restored = await targetDb.games.get(id);
    expect(restored?.rounds).toHaveLength(1);
    expect(restored?.status).toBe('active');
  });
});

describe('writing a game to the flight log', () => {
  const play = async (repo: ReturnType<typeof createRepo>, rules = hkRules) => {
    const id = await repo.createGame({ ...newGame, rules });
    // 丁（我，玩家 3）食 乙 3 番
    await repo.addRound(id, { kind: 'win', winner: 3, selfDraw: false, discarder: 1, points: 3 });
    return id;
  };

  it('writes my net once, finishing the game, and keeps the source on edit', async () => {
    const db = openDb();
    const repo = createRepo(db);
    const id = await play(repo);
    await expect(repo.writeGameToLedger(id, { me: 3, date: '2026-12-11' })).rejects.toThrow(); // 未結束又唔結束
    const r = await repo.writeGameToLedger(id, { me: 3, date: '2026-12-11' }, { finish: true });
    expect(r.ok).toBe(true);
    expect((await db.games.get(id))?.status).toBe('finished');
    const [record] = await db.records.toArray();
    expect(record).toMatchObject({
      result: 'win',
      amountCents: 1600,
      source: { gameId: id, currency: 'HKD', netMinor: 1600 },
    });

    expect(await repo.writeGameToLedger(id, { me: 3, date: '2026-12-11' })).toEqual({
      ok: false,
      error: 'alreadyWritten',
    });
    expect(await db.records.count()).toBe(1);

    if (!record) throw new Error('missing record');
    await repo.updateRecord(record.id, { date: '2026-12-12', result: 'win', amountCents: 1500 });
    expect((await db.records.get(record.id))?.source?.gameId).toBe(id);

    // 刪除紀錄後可以再寫入
    await repo.deleteRecord(record.id);
    expect((await repo.writeGameToLedger(id, { me: 1, date: '2026-12-11' })).ok).toBe(true);
    expect((await db.records.toArray())[0]).toMatchObject({ result: 'loss', amountCents: 1600 });
  });

  it('needs a manual HKD amount for non-HKD games', async () => {
    const db = openDb();
    const repo = createRepo(db);
    const id = await play(repo, { ...hkRules, currency: 'AUD' });
    await repo.finishGame(id);
    expect(await repo.writeGameToLedger(id, { me: 3, date: '2026-12-11' })).toEqual({
      ok: false,
      error: 'hkdRequired',
    });
    expect(
      (await repo.writeGameToLedger(id, { me: 3, date: '2026-12-11', hkdCents: 8000 })).ok,
    ).toBe(true);
    expect((await db.records.toArray())[0]).toMatchObject({
      result: 'win',
      amountCents: 8000,
      source: { currency: 'AUD', netMinor: 1600 },
    });
  });
});
