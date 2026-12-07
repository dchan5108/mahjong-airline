import { describe, expect, it } from 'vitest';
import {
  convertToTrips,
  cumulativeLossSeries,
  filterByRange,
  forecastFromHistory,
  monthlySeries,
  projectLoss,
  recentMonthlyNetLoss,
  resolveReferenceDestination,
  summarize,
  ticketEquivalentText,
  tripMilestones,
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

describe('forecast', () => {
  it('projects monthly loss and converts to trips', () => {
    const total = projectLoss(200_000, 12);
    expect(total).toBe(2_400_000);
    expect(convertToTrips(total ?? 0, 800_000)?.fullTrips).toBe(3);
    expect(projectLoss(-1, 12)).toBeNull();
    expect(projectLoss(Number.MAX_SAFE_INTEGER, 12)).toBeNull();
  });

  it('averages the last six complete months, excluding the current month', () => {
    const result = recentMonthlyNetLoss(
      [
        rec('2025-12-31', 'loss', 999_999), // 窗口之前
        rec('2026-01-10', 'loss', 300_000),
        rec('2026-02-10', 'win', 60_000),
        // 2026-03 至 2026-06 沒有紀錄，以 0 計
        rec('2026-07-02', 'loss', 999_999), // 今個月，不計
      ],
      '2026-07-15',
    );
    expect(result).toEqual({
      status: 'ok',
      averageNetLossCents: 40_000,
      fromMonth: '2026-01',
      toMonth: '2026-06',
    });
  });

  it('crosses a year boundary', () => {
    const result = recentMonthlyNetLoss([rec('2025-07-01', 'loss', 30_000)], '2026-01-05');
    expect(result).toMatchObject({ status: 'ok', fromMonth: '2025-07', toMonth: '2025-12' });
  });

  it('floors a net win at zero', () => {
    const result = recentMonthlyNetLoss([rec('2026-01-01', 'win', 50_000)], '2026-07-01');
    expect(result).toMatchObject({ averageNetLossCents: 0 });
  });

  it('reports insufficient history', () => {
    expect(recentMonthlyNetLoss([], '2026-07-15')).toEqual({ status: 'insufficient' });
    expect(recentMonthlyNetLoss([rec('2026-01-02', 'loss', 100)], '2026-07-15')).toEqual({
      status: 'insufficient',
    });
  });
});

describe('cumulativeLossSeries', () => {
  it('returns month-end cumulative net loss, starting from the first record month', () => {
    const series = cumulativeLossSeries(
      [
        rec('2026-01-10', 'loss', 500_000), // 窗口之前：計入起點
        rec('2026-05-03', 'loss', 200_000),
        rec('2026-06-20', 'win', 900_000), // 淨贏：最低為 0
        rec('2026-07-01', 'loss', 300_000),
      ],
      '2026-07-15',
      3,
    );
    expect(series).toEqual([
      { month: '2026-04', monthsFromNow: -3, netLossCents: 500_000 },
      { month: '2026-05', monthsFromNow: -2, netLossCents: 700_000 },
      { month: '2026-06', monthsFromNow: -1, netLossCents: 0 },
      { month: '2026-07', monthsFromNow: 0, netLossCents: 100_000 },
    ]);
  });

  it('clips the window to the first record month', () => {
    const series = cumulativeLossSeries([rec('2026-06-05', 'loss', 100)], '2026-07-15', 6);
    expect(series.map((p) => p.month)).toEqual(['2026-06', '2026-07']);
  });

  it('includes future-dated records in the current point, matching summarize', () => {
    const records = [rec('2026-06-05', 'loss', 100), rec('2026-09-01', 'loss', 50)];
    const series = cumulativeLossSeries(records, '2026-07-15', 6);
    expect(series.at(-1)?.netLossCents).toBe(summarize(records).netLossCents);
    expect(cumulativeLossSeries([rec('2026-09-01', 'loss', 50)], '2026-07-15', 6)).toEqual([
      { month: '2026-07', monthsFromNow: 0, netLossCents: 50 },
    ]);
  });

  it('returns a single zero point without records', () => {
    expect(cumulativeLossSeries([], '2026-07-15', 6)).toEqual([
      { month: '2026-07', monthsFromNow: 0, netLossCents: 0 },
    ]);
  });
});

describe('tripMilestones', () => {
  const history = [
    { month: '2026-05', monthsFromNow: -2, netLossCents: 700_000 },
    { month: '2026-06', monthsFromNow: -1, netLossCents: 900_000 },
    { month: '2026-07', monthsFromNow: 0, netLossCents: 1_000_000 },
  ];

  it('marks past crossings as cancelled and projects future ones', () => {
    expect(tripMilestones(history, 200_000, 12, 800_000)).toEqual({
      earlierCancelled: 0,
      items: [
        { trip: 1, status: 'cancelled', monthsFromNow: -1 },
        { trip: 2, status: 'projected', monthsFromNow: 3 }, // 差 600,000 ÷ 200,000
        { trip: 3, status: 'projected', monthsFromNow: 7 },
        { trip: 4, status: 'projected', monthsFromNow: 11 },
      ],
      more: 0,
    });
  });

  it('counts a trip exactly reached at the end of the period', () => {
    const { items } = tripMilestones(history, 200_000, 3, 800_000);
    expect(items.at(-1)).toEqual({ trip: 2, status: 'projected', monthsFromNow: 3 });
  });

  it('counts trips cancelled before the window separately', () => {
    const late = [{ month: '2026-07', monthsFromNow: 0, netLossCents: 2_500_000 }];
    expect(tripMilestones(late, 0, 12, 800_000)).toEqual({
      earlierCancelled: 3,
      items: [],
      more: 0,
    });
  });

  it('handles an invalid budget', () => {
    expect(tripMilestones(history, 200_000, 12, 0)).toEqual({
      earlierCancelled: 0,
      items: [],
      more: 0,
    });
  });

  it('caps the listed milestones', () => {
    const plan = tripMilestones(history, 800_000, 12, 800_000);
    expect(plan.items).toHaveLength(6);
    expect(plan.more).toBe(13 - 6); // 1,000,000 + 9,600,000 → 13 程
  });
});

describe('forecastFromHistory', () => {
  it('adds the projection to the current cumulative loss', () => {
    const r = forecastFromHistory(
      [rec('2026-05-10', 'loss', 1_000_000)],
      '2026-07-15',
      200_000,
      12,
      800_000,
    );
    expect(r).toMatchObject({
      currentLossCents: 1_000_000,
      projectedLossCents: 3_400_000,
      nowTrips: 1,
      endTrips: 4,
    });
  });

  it('works without a destination and rejects invalid amounts', () => {
    const r = forecastFromHistory([], '2026-07-15', 200_000, 6, null);
    expect(r).toMatchObject({ projectedLossCents: 1_200_000, nowTrips: null, endTrips: null });
    expect(r?.plan.items).toEqual([]);
    expect(forecastFromHistory([], '2026-07-15', -1, 6, 800_000)).toBeNull();
  });
});

describe('ticketEquivalentText (rounding regression)', () => {
  it('floors to two decimals at the budget boundaries', () => {
    expect(ticketEquivalentText(800_000, 800_000)).toBe('1.00'); // 剛好達到票價
    expect(ticketEquivalentText(799_999, 800_000)).toBe('0.99'); // 低於票價 HK$0.01（舊版顯示 1.00）
    expect(ticketEquivalentText(800_001, 800_000)).toBe('1.00'); // 超過票價少少
    expect(ticketEquivalentText(1_392_000, 800_000)).toBe('1.74');
    expect(ticketEquivalentText(0, 800_000)).toBe('0.00'); // 零淨輸
  });

  it('avoids floating-point errors', () => {
    expect(ticketEquivalentText(115, 100)).toBe('1.15'); // 1.15 × 100 用浮點會變 114.99…
    expect(ticketEquivalentText(29, 100)).toBe('0.29');
    expect(ticketEquivalentText(1, 3)).toBe('0.33');
  });

  it('handles invalid input', () => {
    expect(ticketEquivalentText(100, 0)).toBeNull();
    expect(ticketEquivalentText(-1, 100)).toBeNull();
  });
});
