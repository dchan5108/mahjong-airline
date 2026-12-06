import { TIME_ZONE } from '../config/app';
import type { ISODate } from './types';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const hkDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 指定時刻在香港的日曆日。 */
export function toHKDate(instant: Date): ISODate {
  return hkDateFormatter.format(instant);
}

export function todayHK(now: Date = new Date()): ISODate {
  return toHKDate(now);
}

/** 格式正確且日期真實存在（拒絕 2026-02-30）。 */
export function isValidISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** 'YYYY-MM' */
export function monthOf(date: ISODate): string {
  return date.slice(0, 7);
}

/** 'YYYY' */
export function yearOf(date: ISODate): string {
  return date.slice(0, 4);
}

/** 由 from 至 to（包括兩端）的每個 'YYYY-MM'。 */
export function monthsBetween(fromMonth: string, toMonth: string): string[] {
  const months: string[] = [];
  let [y, m] = fromMonth.split('-').map(Number) as [number, number];
  const [ty, tm] = toMonth.split('-').map(Number) as [number, number];
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}

/** 'YYYY-MM' 加減月份。 */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}
