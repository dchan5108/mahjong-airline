import {
  FORECAST_HISTORY_MONTHS,
  FORECAST_MAX_MILESTONES,
  FORECAST_MAX_MONTHS,
  FORECAST_MIN_MONTHS,
} from '../config/app';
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
// 預測內金額一律以「累計淨贊助」表示：輸為正、贏為負（負數＝贏錢賺返旅費）。

/** 每月淨贊助 × 月數（可為負）。結果超出 safe integer 時回傳 null。 */
export function projectNet(monthlyCents: Cents, months: number): Cents | null {
  const total = monthlyCents * months;
  return Number.isSafeInteger(monthlyCents) && Number.isSafeInteger(total) ? total : null;
}

export type HistoryAverage =
  | { status: 'insufficient' }
  | {
      status: 'ok';
      /** 每月平均淨贊助：正數＝淨輸，負數＝淨贏 */
      averageMonthlyCents: Cents;
      fromMonth: string;
      toMonth: string;
    };

/**
 * 最近 FORECAST_HISTORY_MONTHS 個完整香港日曆月份（不含今個月）的平均每月淨贊助。
 * 先合計該段時間的總輸及總贏，再平均；淨贏為負數。沒有紀錄的月份以 0 計。
 * 只有最早紀錄不遲於該段時間第一日，才算有足夠歷史。
 */
export function recentMonthlyNet(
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
    averageMonthlyCents:
      Math.round((totalLossCents - totalWinCents) / FORECAST_HISTORY_MONTHS) || 0,
    fromMonth,
    toMonth,
  };
}

export interface BalancePoint {
  month: string;
  /** 相對今個月：-1 = 上個月，0 = 今個月 */
  monthsFromNow: number;
  /** 該月月底（今個月即至今）的累計淨贊助：輸為正、贏為負 */
  balanceCents: Cents;
}

/**
 * 最近 months 個月至今個月，每月月底的累計淨贊助（由第一筆紀錄起計，可為負）。
 * 窗口不早於第一筆紀錄月份；沒有紀錄時只回傳今個月一點（0）。
 * 今個月一點計入全部紀錄；取 max(0, …) 即等於首頁累計金額。
 */
export function cumulativeBalanceSeries(
  records: readonly MahjongRecord[],
  today: ISODate,
  months: number = FORECAST_HISTORY_MONTHS,
): BalancePoint[] {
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
    balanceCents:
      -summarize(i === list.length - 1 ? records : records.filter((r) => monthOf(r.date) <= month))
        .netCents || 0,
  }));
}

export interface TripMilestone {
  /** 第幾程（取消或賺到）；回本為 0 */
  trip: number;
  /** cancelled＝已取消；projected＝預計取消；breakeven＝回本；earn＝賺到一程旅費 */
  status: 'cancelled' | 'projected' | 'breakeven' | 'earn';
  /** 發生（或預計發生）的月份，相對今個月 */
  monthsFromNow: number;
}

export interface MilestonePlan {
  /** 窗口之前已取消、無法定位月份的旅行數 */
  earlierCancelled: number;
  items: TripMilestone[];
  /** 超出顯示上限而未列出的里程碑數 */
  more: number;
}

/** 由 current 起每月加 monthlyCents，首次達到 target 的月數；方向不對時 null。 */
function monthsToReach(current: Cents, monthlyCents: Cents, target: Cents): number | null {
  const gap = target - current;
  if (gap === 0) return 0;
  if (monthlyCents === 0 || Math.sign(gap) !== Math.sign(monthlyCents)) return null;
  return Math.ceil(gap / monthlyCents);
}

/** 目前已取消（淨輸達 n × 預算）程數 */
function cancelledCount(balance: Cents, budgetCents: Cents): number {
  return Math.floor(Math.max(0, balance) / budgetCents);
}

/** 目前已賺（淨贏達 n × 預算）程數 */
function earnedCount(balance: Cents, budgetCents: Cents): number {
  return Math.floor(Math.max(0, -balance) / budgetCents);
}

/**
 * 預測期內的里程碑。
 * 已取消：取窗口內最後一次由低於升至達到 n × 預算的月份。
 * 淨輸：預計取消下一程；淨贏：先回本（累計淨贊助回到 0），再每贏夠一程預算賺到一程。
 */
export function tripMilestones(
  history: readonly BalancePoint[],
  monthlyCents: Cents,
  months: number,
  budgetCents: Cents,
): MilestonePlan {
  const current = history.at(-1)?.balanceCents ?? 0;
  if (!isValidBudget(budgetCents) || history.length === 0) {
    return { earlierCancelled: 0, items: [], more: 0 };
  }
  const done = cancelledCount(current, budgetCents);
  const lowest = Math.min(...history.map((p) => p.balanceCents));
  const earlierCancelled = Math.min(done, cancelledCount(lowest, budgetCents));
  const end = current + (projectNet(monthlyCents, months) ?? 0);

  const items: TripMilestone[] = [];
  let total = done - earlierCancelled;
  for (let k = earlierCancelled + 1; k <= done && items.length < FORECAST_MAX_MILESTONES; k++) {
    const target = k * budgetCents;
    let month = 0;
    for (let i = 1; i < history.length; i++) {
      const prev = history[i - 1];
      const point = history[i];
      if (prev && point && prev.balanceCents < target && point.balanceCents >= target) {
        month = point.monthsFromNow;
      }
    }
    items.push({ trip: k, status: 'cancelled', monthsFromNow: month });
  }

  const add = (m: TripMilestone) => {
    if (items.length < FORECAST_MAX_MILESTONES) items.push(m);
  };
  if (monthlyCents > 0) {
    const last = cancelledCount(end, budgetCents);
    total += Math.max(0, last - done);
    for (let k = done + 1; k <= last && items.length < FORECAST_MAX_MILESTONES; k++) {
      const m = monthsToReach(current, monthlyCents, k * budgetCents) ?? 0;
      add({ trip: k, status: 'projected', monthsFromNow: m });
    }
  } else if (monthlyCents < 0) {
    if (current > 0 && end <= 0) {
      total += 1;
      add({
        trip: 0,
        status: 'breakeven',
        monthsFromNow: monthsToReach(current, monthlyCents, 0) ?? 0,
      });
    }
    const first = earnedCount(current, budgetCents);
    const last = earnedCount(end, budgetCents);
    total += Math.max(0, last - first);
    for (let k = first + 1; k <= last && items.length < FORECAST_MAX_MILESTONES; k++) {
      const m = monthsToReach(current, monthlyCents, -k * budgetCents) ?? 0;
      add({ trip: k, status: 'earn', monthsFromNow: m });
    }
  }
  return { earlierCancelled, items, more: total - items.length };
}

export interface Outlook {
  /** 下一個里程碑（不受推算月數限制）；每月 0 或無目的地為 null */
  next: TripMilestone | null;
  /** next 為回本時，之後第一程賺到的旅費 */
  thenEarn: TripMilestone | null;
}

/** 照每月淨贊助直接計下一個里程碑幾多個月後發生。 */
export function forecastOutlook(current: Cents, monthlyCents: Cents, budgetCents: Cents): Outlook {
  const none = { next: null, thenEarn: null };
  if (!isValidBudget(budgetCents) || monthlyCents === 0) return none;
  if (monthlyCents > 0) {
    const trip = cancelledCount(current, budgetCents) + 1;
    const m = monthsToReach(current, monthlyCents, trip * budgetCents);
    return m === null
      ? none
      : { next: { trip, status: 'projected', monthsFromNow: m }, thenEarn: null };
  }
  const trip = earnedCount(current, budgetCents) + 1;
  const m = monthsToReach(current, monthlyCents, -trip * budgetCents);
  if (m === null) return none;
  const earn: TripMilestone = { trip, status: 'earn', monthsFromNow: m };
  if (current <= 0) return { next: earn, thenEarn: null };
  const b = monthsToReach(current, monthlyCents, 0) ?? 0;
  return { next: { trip: 0, status: 'breakeven', monthsFromNow: b }, thenEarn: earn };
}

/** 推算月數：涵蓋下一個里程碑，向上取至 6 個月倍數，限於最少／最多月數之間。 */
export function forecastHorizon(outlook: Outlook): number {
  const last = (outlook.thenEarn ?? outlook.next)?.monthsFromNow;
  if (last === undefined) return FORECAST_MIN_MONTHS;
  const rounded = Math.ceil((last + 1) / 6) * 6;
  return Math.min(FORECAST_MAX_MONTHS, Math.max(FORECAST_MIN_MONTHS, rounded));
}

/**
 * 同歷史平均比較，下一程取消延遲幾多個月（負數＝提早）。
 * 假設唔再淨輸時回傳 'never'；歷史平均唔係淨輸或預算無效時回傳 null。
 */
export function cancellationShift(
  current: Cents,
  baselineMonthlyCents: Cents,
  assumedMonthlyCents: Cents,
  budgetCents: Cents,
): number | 'never' | null {
  if (baselineMonthlyCents <= 0 || !isValidBudget(budgetCents)) return null;
  const base = forecastOutlook(current, baselineMonthlyCents, budgetCents).next;
  if (!base) return null;
  if (assumedMonthlyCents <= 0) return 'never';
  const assumed = forecastOutlook(current, assumedMonthlyCents, budgetCents).next;
  return assumed ? assumed.monthsFromNow - base.monthsFromNow : null;
}

export interface ForecastResult {
  history: BalancePoint[];
  /** 目前累計淨贊助（可為負） */
  currentCents: Cents;
  /** 推算月數（自動計） */
  months: number;
  /** 目前累計 + 每月金額 × 月數（可為負） */
  projectedCents: Cents;
  /** 目前已取消／已賺程數；目的地無效時為 null */
  cancelledNow: number | null;
  earnedNow: number | null;
  outlook: Outlook;
  plan: MilestonePlan;
}

/** 未來預測：過去實際累計 + 未來推算。金額超出範圍時回傳 null。 */
export function forecastFromHistory(
  records: readonly MahjongRecord[],
  today: ISODate,
  monthlyCents: Cents,
  budgetCents: Cents | null,
): ForecastResult | null {
  if (!Number.isSafeInteger(monthlyCents)) return null;
  const history = cumulativeBalanceSeries(records, today);
  const currentCents = history.at(-1)?.balanceCents ?? 0;
  const valid = budgetCents !== null && isValidBudget(budgetCents);
  const outlook = valid
    ? forecastOutlook(currentCents, monthlyCents, budgetCents)
    : { next: null, thenEarn: null };
  const months = forecastHorizon(outlook);
  const added = projectNet(monthlyCents, months);
  if (added === null) return null;
  const projectedCents = currentCents + added;
  if (!Number.isSafeInteger(projectedCents)) return null;
  return {
    history,
    currentCents,
    months,
    projectedCents,
    cancelledNow: valid ? cancelledCount(currentCents, budgetCents) : null,
    earnedNow: valid ? earnedCount(currentCents, budgetCents) : null,
    outlook,
    plan: valid
      ? tripMilestones(history, monthlyCents, months, budgetCents)
      : { earlierCancelled: 0, items: [], more: 0 },
  };
}
