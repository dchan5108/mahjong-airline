import { monthOf, monthsBetween, yearOf } from './dates';
import type { Cents, Destination, ISODate, MahjongRecord, Settings } from './types';

/**
 * 所有金額統計及旅行換算的唯一來源。各頁面只可經此模組取得數字。
 */

export interface Summary {
  count: number;
  totalWinCents: Cents;
  totalLossCents: Cents;
  /** 總贏 − 總輸 */
  netCents: Cents;
  /** max(0, 總輸 − 總贏) */
  netLossCents: Cents;
  /** 淨輸贏 ÷ 次數（四捨五入至仙）；無紀錄為 0 */
  averageNetCents: Cents;
  maxSingleLossCents: Cents;
  maxSingleWinCents: Cents;
}

export function summarize(records: readonly MahjongRecord[]): Summary {
  let totalWinCents = 0;
  let totalLossCents = 0;
  let maxSingleLossCents = 0;
  let maxSingleWinCents = 0;
  for (const r of records) {
    if (r.result === 'win') {
      totalWinCents += r.amountCents;
      maxSingleWinCents = Math.max(maxSingleWinCents, r.amountCents);
    } else if (r.result === 'loss') {
      totalLossCents += r.amountCents;
      maxSingleLossCents = Math.max(maxSingleLossCents, r.amountCents);
    }
  }
  const netCents = totalWinCents - totalLossCents;
  const count = records.length;
  return {
    count,
    totalWinCents,
    totalLossCents,
    netCents,
    netLossCents: Math.max(0, -netCents),
    averageNetCents: count === 0 ? 0 : Math.round(netCents / count),
    maxSingleLossCents,
    maxSingleWinCents,
  };
}

export type Range = 'month' | 'year' | 'all';

export function filterByRange(
  records: readonly MahjongRecord[],
  range: Range,
  today: ISODate,
): MahjongRecord[] {
  if (range === 'all') return [...records];
  const key = range === 'month' ? monthOf : yearOf;
  const target = key(today);
  return records.filter((r) => key(r.date) === target);
}

export interface TripConversion {
  /** 淨損失 ÷ 預算（可有小數） */
  trips: number;
  fullTrips: number;
  /** 距離下一次完整旅行仲差幾多 */
  gapCents: Cents;
  /** 下一次旅行的進度 0–1 */
  progress: number;
}

export function isValidBudget(budgetCents: unknown): budgetCents is Cents {
  return typeof budgetCents === 'number' && Number.isSafeInteger(budgetCents) && budgetCents > 0;
}

/** 預算無效時回傳 null。每個目的地獨立計算，不可加總。 */
export function convertToTrips(netLossCents: Cents, budgetCents: Cents): TripConversion | null {
  if (!isValidBudget(budgetCents) || netLossCents < 0) return null;
  const fullTrips = Math.floor(netLossCents / budgetCents);
  const remainder = netLossCents % budgetCents;
  return {
    trips: netLossCents / budgetCents,
    fullTrips,
    gapCents: budgetCents - remainder,
    progress: remainder / budgetCents,
  };
}

export function sortByBudget(destinations: readonly Destination[]): Destination[] {
  return [...destinations].sort(
    (a, b) => a.budgetCents - b.budgetCents || a.name.localeCompare(b.name),
  );
}

export type Milestone =
  | { status: 'none' }
  | { status: 'allReached' }
  | { status: 'next'; destination: Destination; gapCents: Cents };

/** 預算由低至高，第一個仍未達到的目的地。 */
export function nextMilestone(
  netLossCents: Cents,
  destinations: readonly Destination[],
): Milestone {
  const valid = sortByBudget(destinations.filter((d) => isValidBudget(d.budgetCents)));
  if (valid.length === 0) return { status: 'none' };
  const next = valid.find((d) => d.budgetCents > netLossCents);
  return next
    ? { status: 'next', destination: next, gapCents: next.budgetCents - netLossCents }
    : { status: 'allReached' };
}

/** 設定的參考目的地；已被刪除則用預算最低的有效目的地；都冇則 null。 */
export function resolveReferenceDestination(
  destinations: readonly Destination[],
  settings: Settings | undefined,
): Destination | null {
  const valid = destinations.filter((d) => isValidBudget(d.budgetCents));
  const chosen = valid.find((d) => d.id === settings?.referenceDestinationId);
  return chosen ?? sortByBudget(valid)[0] ?? null;
}

export interface MonthPoint {
  month: string;
  netCents: Cents;
  count: number;
}

/** 由第一筆紀錄月份（或 range 起點）至今日月份，每月淨輸贏及次數；沒有紀錄的月份為 0。 */
export function monthlySeries(
  records: readonly MahjongRecord[],
  range: Range,
  today: ISODate,
): MonthPoint[] {
  const inRange = filterByRange(records, range, today);
  const endMonth = monthOf(today);
  let startMonth: string;
  if (range === 'month') startMonth = endMonth;
  else if (range === 'year') startMonth = `${yearOf(today)}-01`;
  else {
    const earliest = inRange.reduce<string | null>(
      (min, r) => (min === null || r.date < min ? r.date : min),
      null,
    );
    startMonth = earliest ? monthOf(earliest) : endMonth;
  }
  const points = new Map<string, MonthPoint>(
    monthsBetween(startMonth, endMonth).map((month) => [month, { month, netCents: 0, count: 0 }]),
  );
  for (const r of inRange) {
    const point = points.get(monthOf(r.date));
    if (!point) continue; // 未來日期的紀錄不計入圖表
    point.count += 1;
    if (r.result === 'win') point.netCents += r.amountCents;
    else if (r.result === 'loss') point.netCents -= r.amountCents;
  }
  return [...points.values()];
}

/** 列表顯示順序：日期新至舊，同日則較新建立者先。 */
export function sortRecordsNewestFirst(records: readonly MahjongRecord[]): MahjongRecord[] {
  return [...records].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

/** 帶正負號的單筆金額：贏為正、輸為負、和為 0。 */
export function signedAmount(record: MahjongRecord): Cents {
  if (record.result === 'win') return record.amountCents;
  if (record.result === 'loss') return -record.amountCents;
  return 0;
}
