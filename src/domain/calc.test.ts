import { describe, expect, it } from 'vitest';
import {
  cancellationShift,
  convertToTrips,
  cumulativeBalanceSeries,
  filterByRange,
  forecastFromHistory,
  forecastHorizon,
  forecastOutlook,
  monthlySeries,
  projectNet,
  recentMonthlyNet,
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
  it('projects monthly net (loss or win) and converts to trips', () => {
    const total = projectNet(200_000, 12);
    expect(total).toBe(2_400_000);
    expect(convertToTrips(total ?? 0, 800_000)?.fullTrips).toBe(3);
    expect(projectNet(-100, 12)).toBe(-1_200);
    expect(projectNet(Number.MAX_SAFE_INTEGER, 12)).toBeNull();
  });

  it('averages the last six complete months, excluding the current month', () => {
    const result = recentMonthlyNet(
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
      averageMonthlyCents: 40_000,
      fromMonth: '2026-01',
      toMonth: '2026-06',
    });
  });

  it('crosses a year boundary', () => {
    const result = recentMonthlyNet([rec('2025-07-01', 'loss', 30_000)], '2026-01-05');
    expect(result).toMatchObject({ status: 'ok', fromMonth: '2025-07', toMonth: '2025-12' });
  });

  it('keeps a net win as a negative average', () => {
    const result = recentMonthlyNet([rec('2026-01-01', 'win', 60_000)], '2026-07-01');
    expect(result).toMatchObject({ averageMonthlyCents: -10_000 });
  });

  it('reports insufficient history', () => {
    expect(recentMonthlyNet([], '2026-07-15')).toEqual({ status: 'insufficient' });
    expect(recentMonthlyNet([rec('2026-01-02', 'loss', 100)], '2026-07-15')).toEqual({
      status: 'insufficient',
    });
  });
});

describe('cumulativeBalanceSeries', () => {
  it('returns month-end cumulative net sponsorship, negative when net winning', () => {
    const series = cumulativeBalanceSeries(
      [
        rec('2026-01-10', 'loss', 500_000), // 窗口之前：計入起點
        rec('2026-05-03', 'loss', 200_000),
        rec('2026-06-20', 'win', 900_000), // 淨贏：負數
        rec('2026-07-01', 'loss', 300_000),
      ],
      '2026-07-15',
      3,
    );
    expect(series).toEqual([
      { month: '2026-04', monthsFromNow: -3, balanceCents: 500_000 },
      { month: '2026-05', monthsFromNow: -2, balanceCents: 700_000 },
      { month: '2026-06', monthsFromNow: -1, balanceCents: -200_000 },
      { month: '2026-07', monthsFromNow: 0, balanceCents: 100_000 },
    ]);
  });

  it('clips the window to the first record month', () => {
    const series = cumulativeBalanceSeries([rec('2026-06-05', 'loss', 100)], '2026-07-15', 6);
    expect(series.map((p) => p.month)).toEqual(['2026-06', '2026-07']);
  });

  it('includes future-dated records in the current point, matching summarize', () => {
    const records = [rec('2026-06-05', 'loss', 100), rec('2026-09-01', 'loss', 50)];
    const series = cumulativeBalanceSeries(records, '2026-07-15', 6);
    expect(series.at(-1)?.balanceCents).toBe(summarize(records).netLossCents);
    expect(cumulativeBalanceSeries([rec('2026-09-01', 'loss', 50)], '2026-07-15', 6)).toEqual([
      { month: '2026-07', monthsFromNow: 0, balanceCents: 50 },
    ]);
  });

  it('returns a single zero point without records', () => {
    expect(cumulativeBalanceSeries([], '2026-07-15', 6)).toEqual([
      { month: '2026-07', monthsFromNow: 0, balanceCents: 0 },
    ]);
  });
});

describe('tripMilestones', () => {
  const history = [
    { month: '2026-05', monthsFromNow: -2, balanceCents: 700_000 },
    { month: '2026-06', monthsFromNow: -1, balanceCents: 900_000 },
    { month: '2026-07', monthsFromNow: 0, balanceCents: 1_000_000 },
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

  it('projects breakeven and earned trips when winning', () => {
    // 1,000,000 → 每月贏 300,000；12 個月後 −2,600,000
    expect(tripMilestones(history, -300_000, 12, 800_000)).toEqual({
      earlierCancelled: 0,
      items: [
        { trip: 1, status: 'cancelled', monthsFromNow: -1 },
        { trip: 0, status: 'breakeven', monthsFromNow: 4 },
        { trip: 1, status: 'earn', monthsFromNow: 6 }, // 1,800,000 ÷ 300,000
        { trip: 2, status: 'earn', monthsFromNow: 9 },
        { trip: 3, status: 'earn', monthsFromNow: 12 },
      ],
      more: 0,
    });
  });

  it('counts trips cancelled before the window separately', () => {
    const late = [{ month: '2026-07', monthsFromNow: 0, balanceCents: 2_500_000 }];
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

  it('caps the listed milestones without iterating every trip', () => {
    const plan = tripMilestones(history, 800_000, 12, 800_000);
    expect(plan.items).toHaveLength(6);
    expect(plan.more).toBe(13 - 6); // 1,000,000 + 9,600,000 → 13 程
    expect(tripMilestones(history, -1_000_000_000, 60, 1).more).toBeGreaterThan(1e9);
  });
});

describe('forecastOutlook / forecastHorizon / cancellationShift', () => {
  it('computes the next cancellation directly', () => {
    const o = forecastOutlook(1_000_000, 200_000, 800_000);
    expect(o).toEqual({ next: { trip: 2, status: 'projected', monthsFromNow: 3 }, thenEarn: null });
    expect(forecastHorizon(o)).toBe(12);
  });

  it('computes breakeven then the first earned trip', () => {
    const o = forecastOutlook(1_000_000, -300_000, 800_000);
    expect(o).toEqual({
      next: { trip: 0, status: 'breakeven', monthsFromNow: 4 },
      thenEarn: { trip: 1, status: 'earn', monthsFromNow: 6 },
    });
    expect(forecastOutlook(-900_000, -100_000, 800_000).next).toEqual({
      trip: 2,
      status: 'earn',
      monthsFromNow: 7,
    });
  });

  it('extends the horizon to cover the next milestone, capped', () => {
    expect(forecastHorizon({ next: null, thenEarn: null })).toBe(12);
    expect(forecastHorizon(forecastOutlook(0, 100_000, 2_000_000))).toBe(24); // 20 個月
    expect(forecastHorizon(forecastOutlook(0, 1, 800_000))).toBe(60);
  });

  it('compares the next cancellation with the historical average', () => {
    expect(cancellationShift(0, 200_000, 100_000, 800_000)).toBe(4); // 4 → 8 個月
    expect(cancellationShift(0, 200_000, 400_000, 800_000)).toBe(-2);
    expect(cancellationShift(0, 200_000, -1, 800_000)).toBe('never');
    expect(cancellationShift(0, -200_000, 100_000, 800_000)).toBeNull();
  });
});

describe('forecastFromHistory', () => {
  it('adds the projection to the current cumulative balance', () => {
    const r = forecastFromHistory(
      [rec('2026-05-10', 'loss', 1_000_000)],
      '2026-07-15',
      200_000,
      800_000,
    );
    expect(r).toMatchObject({
      currentCents: 1_000_000,
      months: 12,
      projectedCents: 3_400_000,
      cancelledNow: 1,
      earnedNow: 0,
    });
  });

  it('projects winnings below zero', () => {
    const r = forecastFromHistory(
      [rec('2026-05-10', 'win', 900_000)],
      '2026-07-15',
      -100_000,
      800_000,
    );
    expect(r).toMatchObject({ currentCents: -900_000, projectedCents: -2_100_000, earnedNow: 1 });
  });

  it('works without a destination and rejects invalid amounts', () => {
    const r = forecastFromHistory([], '2026-07-15', 200_000, null);
    expect(r).toMatchObject({ months: 12, projectedCents: 2_400_000, cancelledNow: null });
    expect(r?.plan.items).toEqual([]);
    expect(forecastFromHistory([], '2026-07-15', Number.MAX_SAFE_INTEGER, 800_000)).toBeNull();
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
