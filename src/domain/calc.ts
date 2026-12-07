import { FORECAST_HISTORY_MONTHS, FORECAST_MAX_MILESTONES } from '../config/app';
import { addMonths, monthOf, monthsBetween, yearOf } from './dates';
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

/**
 * 機票等值，向下取至兩位小數（例如 0.99，唔會四捨五入成 1.00）。
 * 用整數運算避免浮點誤差：floor(淨損失 × 100 ÷ 預算)。預算無效回傳 null。
 */
export function ticketEquivalentText(netLossCents: Cents, budgetCents: Cents): string | null {
  if (!isValidBudget(budgetCents) || netLossCents < 0) return null;
  const scaled = netLossCents * 100;
  if (!Number.isSafeInteger(scaled)) return null;
  const hundredths = Math.floor(scaled / budgetCents);
  return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, '0')}`;
}

export function sortByBudget(destinations: readonly Destination[]): Destination[] {
  return [...destinations].sort(
    (a, b) => a.budgetCents - b.budgetCents || a.name.localeCompare(b.name),
  );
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

/* ---------- 未來航班取消預測（情境推算，不寫入任何資料） ---------- */

/** 假設每月淨輸金額 × 月數。結果超出 safe integer 時回傳 null。 */
export function projectLoss(monthlyNetLossCents: Cents, months: number): Cents | null {
  const total = monthlyNetLossCents * months;
  return monthlyNetLossCents >= 0 && Number.isSafeInteger(total) ? total : null;
}

export type HistoryAverage =
  | { status: 'insufficient' }
  | { status: 'ok'; averageNetLossCents: Cents; fromMonth: string; toMonth: string };

/**
 * 最近 FORECAST_HISTORY_MONTHS 個完整香港日曆月份（不含今個月）的平均每月淨損失。
 * 先合計該段時間的總輸及總贏，再平均；最低為 0。沒有紀錄的月份以 0 計。
 * 只有最早紀錄不遲於該段時間第一日，才算有足夠歷史。
 */
export function recentMonthlyNetLoss(
  records: readonly MahjongRecord[],
  today: ISODate,
): HistoryAverage {
  const toMonth = addMonths(monthOf(today), -1);
  const fromMonth = addMonths(monthOf(today), -FORECAST_HISTORY_MONTHS);
  const earliest = records.reduce<string | null>(
    (min, r) => (min === null || r.date < min ? r.date : min),
    null,
  );
  if (earliest === null || earliest > `${fromMonth}-01`) return { status: 'insufficient' };
  const window = records.filter((r) => {
    const month = monthOf(r.date);
    return month >= fromMonth && month <= toMonth;
  });
  const { totalLossCents, totalWinCents } = summarize(window);
  return {
    status: 'ok',
    averageNetLossCents: Math.max(
      0,
      Math.round((totalLossCents - totalWinCents) / FORECAST_HISTORY_MONTHS),
    ),
    fromMonth,
    toMonth,
  };
}

export interface LossPoint {
  month: string;
  /** 相對今個月：-1 = 上個月，0 = 今個月 */
  monthsFromNow: number;
  /** 該月月底（今個月即至今）的累計淨損失，最低為 0 */
  netLossCents: Cents;
}

/**
 * 最近 months 個月至今個月，每月月底的累計淨損失（由第一筆紀錄起計）。
 * 窗口不早於第一筆紀錄月份；沒有紀錄時只回傳今個月一點（0）。
 * 今個月一點計入全部紀錄，確保與首頁累計金額相同。
 */
export function cumulativeLossSeries(
  records: readonly MahjongRecord[],
  today: ISODate,
  months: number = FORECAST_HISTORY_MONTHS,
): LossPoint[] {
  const thisMonth = monthOf(today);
  const earliest = records.reduce<string | null>(
    (min, r) => (min === null || r.date < min ? r.date : min),
    null,
  );
  let start = addMonths(thisMonth, -months);
  if (earliest === null || monthOf(earliest) > thisMonth) start = thisMonth;
  else if (monthOf(earliest) > start) start = monthOf(earliest);
  const list = monthsBetween(start, thisMonth);
  return list.map((month, i) => ({
    month,
    monthsFromNow: i - (list.length - 1),
    // 最後一點（今個月）計入全部紀錄（包括未來日期），與首頁 summarize(records) 一致
    netLossCents: summarize(
      i === list.length - 1 ? records : records.filter((r) => monthOf(r.date) <= month),
    ).netLossCents,
  }));
}

export interface TripMilestone {
  trip: number;
  status: 'cancelled' | 'projected';
  /** 取消發生（或預計發生）的月份，相對今個月 */
  monthsFromNow: number;
}

export interface MilestonePlan {
  /** 窗口之前已取消、無法定位月份的旅行數 */
  earlierCancelled: number;
  items: TripMilestone[];
  /** 超出顯示上限而未列出的旅行數 */
  more: number;
}

/**
 * 每程旅行（累計淨損失達 n × 預算）的取消月份。
 * 已取消：取窗口內最後一次由低於升至達到該金額的月份。
 * 預計：由目前累計金額起，每月加 monthlyNetLossCents，推算 months 個月。
 */
export function tripMilestones(
  history: readonly LossPoint[],
  monthlyNetLossCents: Cents,
  months: number,
  budgetCents: Cents,
): MilestonePlan {
  const current = history.at(-1)?.netLossCents ?? 0;
  if (!isValidBudget(budgetCents) || history.length === 0) {
    return { earlierCancelled: 0, items: [], more: 0 };
  }
  const done = Math.floor(current / budgetCents);
  const lowest = Math.min(...history.map((p) => p.netLossCents));
  const earlierCancelled = Math.min(done, Math.floor(lowest / budgetCents));
  const added = monthlyNetLossCents > 0 ? projectLoss(monthlyNetLossCents, months) : 0;
  const totalTrips = added === null ? done : Math.floor((current + added) / budgetCents);

  const items: TripMilestone[] = [];
  for (
    let k = earlierCancelled + 1;
    k <= totalTrips && items.length < FORECAST_MAX_MILESTONES;
    k++
  ) {
    const target = k * budgetCents;
    if (k <= done) {
      let month = 0;
      for (let i = 1; i < history.length; i++) {
        const prev = history[i - 1];
        const point = history[i];
        if (prev && point && prev.netLossCents < target && point.netLossCents >= target) {
          month = point.monthsFromNow;
        }
      }
      items.push({ trip: k, status: 'cancelled', monthsFromNow: month });
    } else {
      const monthsFromNow = Math.ceil((target - current) / monthlyNetLossCents);
      items.push({ trip: k, status: 'projected', monthsFromNow });
    }
  }
  return { earlierCancelled, items, more: totalTrips - earlierCancelled - items.length };
}

export interface ForecastResult {
  history: LossPoint[];
  currentLossCents: Cents;
  /** 目前累計 + 每月金額 × 月數 */
  projectedLossCents: Cents;
  /** 目的地無效時為 null */
  nowTrips: number | null;
  endTrips: number | null;
  plan: MilestonePlan;
}

/** 未來航班取消預測：過去實際累計 + 未來推算。金額超出範圍時回傳 null。 */
export function forecastFromHistory(
  records: readonly MahjongRecord[],
  today: ISODate,
  monthlyNetLossCents: Cents,
  months: number,
  budgetCents: Cents | null,
): ForecastResult | null {
  const added = projectLoss(monthlyNetLossCents, months);
  if (added === null) return null;
  const history = cumulativeLossSeries(records, today);
  const currentLossCents = history.at(-1)?.netLossCents ?? 0;
  const projectedLossCents = currentLossCents + added;
  if (!Number.isSafeInteger(projectedLossCents)) return null;
  const now = budgetCents === null ? null : convertToTrips(currentLossCents, budgetCents);
  const endConv = budgetCents === null ? null : convertToTrips(projectedLossCents, budgetCents);
  return {
    history,
    currentLossCents,
    projectedLossCents,
    nowTrips: now?.fullTrips ?? null,
    endTrips: endConv?.fullTrips ?? null,
    plan:
      budgetCents === null
        ? { earlierCancelled: 0, items: [], more: 0 }
        : tripMilestones(history, monthlyNetLossCents, months, budgetCents),
  };
}
