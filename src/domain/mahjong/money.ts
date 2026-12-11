import { LOCALE } from '../../config/app';
import { type MahjongCurrency, MINOR_PER_UNIT } from '../../config/mahjong/currency';

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: MahjongCurrency, digits: number, symbol: boolean): Intl.NumberFormat {
  const key = `${currency}:${digits}:${symbol}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, {
      ...(symbol ? { style: 'currency', currency } : {}),
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatters.set(key, f);
  }
  return f;
}

/** 'HK$24'、'A$0.25'、'NT$180'；signed 時正數加 '+'，負數用 '−'；symbol: false 只顯示數字（空間不足時用）。 */
export function formatMinor(
  minor: number,
  currency: MahjongCurrency,
  { signed = false, symbol = true } = {},
): string {
  const per = MINOR_PER_UNIT[currency];
  const abs = Math.abs(minor);
  const text = formatter(currency, abs % per === 0 ? 0 : 2, symbol).format(abs / per);
  if (minor < 0) return `−${text}`;
  return signed && minor > 0 ? `+${text}` : text;
}

const AMOUNT_PATTERN = /^(\d{1,9})(?:\.(\d{1,2}))?$/;

/** 使用者輸入（元）→ 最小單位；TWD 不接受小數。無效則 null。 */
export function parseToMinor(input: string, currency: MahjongCurrency): number | null {
  const match = AMOUNT_PATTERN.exec(input.trim().replaceAll(',', ''));
  if (!match) return null;
  const [, whole = '', fraction = ''] = match;
  const per = MINOR_PER_UNIT[currency];
  if (per === 1) return fraction && Number(fraction) !== 0 ? null : Number(whole);
  return Number(whole) * per + Number(fraction.padEnd(2, '0'));
}

/** 「分」（元的百分之一）→ 最小單位；不能以整數表示時回傳 null（例如 TWD 0.5 元）。 */
export function centiUnitsToMinor(centiUnits: number, currency: MahjongCurrency): number | null {
  const minor = (centiUnits * MINOR_PER_UNIT[currency]) / 100;
  return Number.isSafeInteger(minor) ? minor : null;
}

/** 最小單位 → 表單預填字串（元）。 */
export function minorToInput(minor: number, currency: MahjongCurrency): string {
  const per = MINOR_PER_UNIT[currency];
  if (per === 1) return String(minor);
  const whole = Math.trunc(minor / per);
  const fraction = minor % per;
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, '0')}`;
}
