import { describe, expect, it } from 'vitest';
import {
  convertToTrips,
  filterByRange,
  monthlySeries,
  nextMilestone,
  resolveReferenceDestination,
  summarize,
} from './calc';
import { dest, rec } from './testFixtures';

describe('summarize', () => {
  it('handles no records', () => {
    const s = summarize([]);
    expect(s).toMatchObject({ count: 0, netCents: 0, netLossCents: 0, averageNetCents: 0 });
  });

  it('handles losses only', () => {
    const s = summarize([rec('2026-01-01', 'loss', 10000), rec('2026-01-02', 'loss', 5000)]);
    expect(s).toMatchObject({
      totalLossCents: 15000,
      totalWinCents: 0,
      netCents: -15000,
      netLossCents: 15000,
      averageNetCents: -7500,
      maxSingleLossCents: 10000,
    });
  });

  it('handles wins only without negative loss', () => {
    const s = summarize([rec('2026-01-01', 'win', 20000)]);
    expect(s).toMatchObject({ netCents: 20000, netLossCents: 0, maxSingleWinCents: 20000 });
  });

  it('handles mixed results and draws', () => {
    const s = summarize([
      rec('2026-01-01', 'loss', 30000),
      rec('2026-01-02', 'win', 10000),
      rec('2026-01-03', 'draw', 0),
    ]);
    expect(s).toMatchObject({ count: 3, netCents: -20000, netLossCents: 20000 });
    expect(s.averageNetCents).toBe(-6667);
  });

  it('handles net zero', () => {
    const s = summarize([rec('2026-01-01', 'loss', 5000), rec('2026-01-02', 'win', 5000)]);
    expect(s).toMatchObject({ netCents: 0, netLossCents: 0 });
  });

  it('sums decimal amounts exactly', () => {
    const s = summarize([rec('2026-01-01', 'loss', 10), rec('2026-01-02', 'loss', 20)]);
    expect(s.totalLossCents).toBe(30);
  });

  it('recalculates after edit and delete', () => {
    const a = rec('2026-01-01', 'loss', 10000);
    const b = rec('2026-01-02', 'loss', 5000);
    const edited = [{ ...a, result: 'win' as const }, b];
    expect(summarize(edited).netCents).toBe(5000);
    expect(summarize([b]).netCents).toBe(-5000);
  });
});

describe('filterByRange', () => {
  const records = [
    rec('2025-12-31', 'loss', 100),
    rec('2026-01-01', 'loss', 200),
    rec('2026-02-15', 'loss', 400),
  ];
  it('filters month and year across boundaries', () => {
    expect(filterByRange(records, 'month', '2026-01-20').map((r) => r.amountCents)).toEqual([200]);
    expect(filterByRange(records, 'year', '2026-03-01').map((r) => r.amountCents)).toEqual([
      200, 400,
    ]);
    expect(filterByRange(records, 'all', '2026-03-01')).toHaveLength(3);
  });
});

describe('convertToTrips', () => {
  it('converts net loss to trips', () => {
    expect(convertToTrips(1_700_000, 800_000)).toEqual({
      trips: 2.125,
      fullTrips: 2,
      gapCents: 700_000,
      progress: 0.125,
    });
  });

  it('returns zero trips and full gap when no loss', () => {
    expect(convertToTrips(0, 800_000)).toMatchObject({ fullTrips: 0, gapCents: 800_000 });
  });

  it('returns null for zero or invalid budget', () => {
    expect(convertToTrips(1000, 0)).toBeNull();
    expect(convertToTrips(1000, -5)).toBeNull();
    expect(convertToTrips(1000, 1.5)).toBeNull();
    expect(convertToTrips(1000, Number.NaN)).toBeNull();
  });

  it('recalculates when budget changes', () => {
    expect(convertToTrips(800_000, 800_000)?.fullTrips).toBe(1);
    expect(convertToTrips(800_000, 400_000)?.fullTrips).toBe(2);
  });
});

describe('nextMilestone', () => {
  const ds = [dest('a', 1000), dest('b', 5000), dest('bad', 0)];
  it('finds the cheapest unreached destination', () => {
    expect(nextMilestone(2000, ds)).toMatchObject({
      status: 'next',
      destination: { id: 'b' },
      gapCents: 3000,
    });
  });
  it('handles no destinations', () => {
    expect(nextMilestone(2000, [])).toEqual({ status: 'none' });
    expect(nextMilestone(2000, [dest('bad', 0)])).toEqual({ status: 'none' });
  });
  it('handles all budgets exceeded', () => {
    expect(nextMilestone(5000, ds)).toEqual({ status: 'allReached' });
  });
});

describe('resolveReferenceDestination', () => {
  const ds = [dest('tokyo', 8000), dest('macau', 1500)];
  it('uses the chosen destination', () => {
    expect(
      resolveReferenceDestination(ds, { key: 'app', referenceDestinationId: 'tokyo' })?.id,
    ).toBe('tokyo');
  });
  it('falls back to cheapest when chosen one was deleted', () => {
    expect(
      resolveReferenceDestination(ds, { key: 'app', referenceDestinationId: 'gone' })?.id,
    ).toBe('macau');
  });
  it('returns null without destinations', () => {
    expect(resolveReferenceDestination([], undefined)).toBeNull();
  });
});

describe('monthlySeries', () => {
  it('fills empty months across a year boundary', () => {
    const series = monthlySeries(
      [rec('2025-11-10', 'loss', 100), rec('2026-01-05', 'win', 300)],
      'all',
      '2026-01-20',
    );
    expect(series).toEqual([
      { month: '2025-11', netCents: -100, count: 1 },
      { month: '2025-12', netCents: 0, count: 0 },
      { month: '2026-01', netCents: 300, count: 1 },
    ]);
  });
  it('covers January to current month for year range', () => {
    expect(monthlySeries([], 'year', '2026-03-01').map((p) => p.month)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });
});
