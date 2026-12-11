import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT_CENTS } from '../config/app';
import { createBackup, parseBackup } from './backup';
import type { Game, GameRules } from './mahjong/game';
import { dest, rec } from './testFixtures';

const base = () =>
  createBackup(
    {
      records: [rec('2026-01-01', 'loss', 1999), rec('2026-01-02', 'draw', 0)],
      destinations: [dest('tokyo', 800000)],
      referenceDestinationId: 'tokyo',
    },
    new Date('2026-01-03T00:00:00Z'),
  );

const roundTrip = (v: unknown) => parseBackup(JSON.parse(JSON.stringify(v)));

describe('backup', () => {
  it('round-trips a valid backup', () => {
    const result = roundTrip(base());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.records).toHaveLength(2);
      expect(result.data.referenceDestinationId).toBe('tokyo');
    }
  });

  it.each([
    ['not an object', 'hello'],
    ['wrong app', { ...base(), app: 'other' }],
    ['unsupported version', { ...base(), formatVersion: 99 }],
    ['missing records', { ...base(), records: undefined }],
  ])('rejects %s', (_label, input) => {
    expect(roundTrip(input).ok).toBe(false);
  });

  const withRecord = (patch: Record<string, unknown>) => {
    const b = base();
    return { ...b, records: [{ ...b.records[0], ...patch }] };
  };

  it.each([
    ['impossible date', { date: '2026-02-30' }],
    ['negative amount', { amountCents: -1 }],
    ['decimal cents', { amountCents: 1.5 }],
    ['amount over limit', { amountCents: MAX_AMOUNT_CENTS + 1 }],
    ['unsafe integer', { amountCents: Number.MAX_SAFE_INTEGER + 2 }],
    ['unknown result', { result: 'bet' }],
    ['draw with amount', { result: 'draw', amountCents: 100 }],
  ])('rejects record with %s', (_label, patch) => {
    expect(roundTrip(withRecord(patch)).ok).toBe(false);
  });

  it('rejects duplicate record ids', () => {
    const b = base();
    const first = b.records[0];
    expect(roundTrip({ ...b, records: [first, first] }).ok).toBe(false);
  });

  it('rejects duplicate destination ids and bad airport codes', () => {
    const b = base();
    const d = b.destinations[0];
    expect(roundTrip({ ...b, destinations: [d, d] }).ok).toBe(false);
    expect(roundTrip({ ...b, destinations: [{ ...d, airportCode: 'tokyo' }] }).ok).toBe(false);
  });

  it('accepts destinations without airport code', () => {
    const b = base();
    const d = b.destinations[0];
    expect(roundTrip({ ...b, destinations: [{ ...d, airportCode: undefined }] }).ok).toBe(true);
  });

  it('restores an old v1 backup without nickname and with days', () => {
    const old = {
      app: 'mahjong-airlines',
      formatVersion: 1,
      exportedAt: '2026-12-06T00:00:00.000Z',
      records: [],
      destinations: [
        { id: 'seed-tokyo', name: '東京', airportCode: 'NRT', days: 6, budgetCents: 800000 },
      ],
      settings: { referenceDestinationId: 'seed-tokyo' },
    };
    const result = roundTrip(old);
    expect(result.ok && result.data.nickname).toBeFalsy();
    expect(result.ok && result.data.destinations[0]?.days).toBe(6);
  });

  it('accepts destinations without days and keeps nickname', () => {
    const b = base();
    const d = b.destinations[0];
    const result = roundTrip({
      ...b,
      destinations: [{ ...d, days: undefined }],
      settings: { nickname: '阿明' },
    });
    expect(result.ok && result.data.nickname).toBe('阿明');
  });

  it('rejects an invalid nickname', () => {
    expect(roundTrip({ ...base(), settings: { nickname: 'x'.repeat(50) } }).ok).toBe(false);
  });

  it('drops a reference to a destination not in the backup', () => {
    const result = roundTrip({ ...base(), settings: { referenceDestinationId: 'gone' } });
    expect(result.ok && result.data.referenceDestinationId).toBeFalsy();
  });
});

describe('backup games (v2)', () => {
  const rules: GameRules = {
    variant: 'tw',
    currency: 'TWD',
    tw: { baseMinor: 100, perTaiMinor: 20, capTai: 0 },
  };
  const game = (): Game => ({
    id: 'g1',
    status: 'finished',
    rules,
    players: ['甲', '乙', '丙', '丁'],
    initialDealer: 0,
    rounds: [
      {
        kind: 'win',
        winner: 1,
        selfDraw: false,
        discarder: 2,
        points: 3,
        deltas: [0, 160, -160, 0],
      },
    ],
    createdAt: 1,
    updatedAt: 2,
    finishedAt: 2,
  });
  const withGames = (games: unknown[]) => ({ ...base(), games });

  it('round-trips games', () => {
    const file = createBackup({ records: [], destinations: [], games: [game()] });
    const result = roundTrip(file);
    expect(result.ok && result.data.games).toEqual([game()]);
  });

  it('round-trips records written from a game and rejects duplicates or bad sources', () => {
    const r = {
      ...rec('2026-12-11', 'win', 1600),
      source: { gameId: 'g1', currency: 'HKD' as const, netMinor: 1600 },
    };
    const file = createBackup({ records: [r], destinations: [], games: [game()] });
    const result = roundTrip(file);
    expect(result.ok && result.data.records).toEqual([r]);
    const twice = { ...file, records: [r, { ...r, id: 'other' }] };
    expect(roundTrip(twice).ok).toBe(false);
    const bad = {
      ...file,
      records: [{ ...r, source: { gameId: 'g1', currency: 'USD', netMinor: 1 } }],
    };
    expect(roundTrip(bad).ok).toBe(false);
  });

  it('round-trips a swap round', () => {
    const g = game();
    g.rounds.push({ kind: 'swap', a: 0, b: 1, deltas: [0, 0, 0, 0] });
    const result = roundTrip(createBackup({ records: [], destinations: [], games: [g] }));
    expect(result.ok && result.data.games).toEqual([g]);
    const bad = { ...g, rounds: [{ kind: 'swap', a: 0, b: 7, deltas: [0, 0, 0, 0] }] };
    expect(roundTrip(withGames([bad])).ok).toBe(false);
  });

  it('round-trips 詐糊 rules and rounds; old games without them still restore', () => {
    const g = game();
    g.rules = {
      variant: 'tw',
      currency: 'TWD',
      tw: { baseMinor: 100, perTaiMinor: 20, capTai: 0, falseWinTai: 5 },
      falseWinDealer: 'dealerPasses',
    };
    // 第一局閒家乙胡 → 乙做莊；莊家乙詐胡：三家都加莊家台，5+1 台 = 220
    g.rounds.push({ kind: 'falseWin', seat: 1, deltas: [220, -660, 220, 220] });
    const result = roundTrip(createBackup({ records: [], destinations: [], games: [g] }));
    expect(result.ok && result.data.games).toEqual([g]);
    const badMode = { ...g, rules: { ...g.rules, falseWinDealer: 'later' } };
    expect(roundTrip(withGames([badMode])).ok).toBe(false);
    const badSeat = { ...g, rounds: [{ kind: 'falseWin', seat: 9, deltas: [0, 0, 0, 0] }] };
    expect(roundTrip(withGames([badSeat])).ok).toBe(false);
    expect(roundTrip(withGames([game()])).ok).toBe(true);
  });

  it('rejects tampered rounds, bad rules and duplicates', () => {
    const tampered = game();
    tampered.rounds = [
      {
        kind: 'win',
        winner: 1,
        selfDraw: false,
        discarder: 2,
        points: 3,
        deltas: [0, 999, -999, 0],
      },
    ];
    expect(roundTrip(withGames([tampered])).ok).toBe(false);
    expect(roundTrip(withGames([{ ...game(), rules: { ...rules, currency: 'USD' } }])).ok).toBe(
      false,
    );
    expect(roundTrip(withGames([{ ...game(), players: ['甲', '乙', '丙'] }])).ok).toBe(false);
    expect(roundTrip(withGames([game(), game()])).ok).toBe(false);
  });

  it('rejects more than one active game', () => {
    const a = { ...game(), id: 'a', status: 'active' };
    const b = { ...game(), id: 'b', status: 'active' };
    expect(roundTrip(withGames([a, b])).ok).toBe(false);
  });

  it('requires games in v2 files', () => {
    expect(roundTrip({ ...base(), games: undefined }).ok).toBe(false);
  });
});
