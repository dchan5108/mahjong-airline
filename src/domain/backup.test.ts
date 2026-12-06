import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT_CENTS } from '../config/app';
import { createBackup, parseBackup } from './backup';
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
