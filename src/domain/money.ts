import { CENTS_PER_UNIT, CURRENCY, LOCALE, MAX_AMOUNT_CENTS } from '../config/app';
import type { Cents } from './types';

const AMOUNT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

export function isValidCents(value: unknown, { allowZero = false } = {}): value is Cents {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value <= MAX_AMOUNT_CENTS &&
    (allowZero ? value >= 0 : value > 0)
  );
}

/** 將使用者輸入的金額字串轉為整數仙，不經浮點乘法。無效則回傳 null。 */
export function parseAmountToCents(input: string): Cents | null {
  const match = AMOUNT_PATTERN.exec(input.trim().replaceAll(',', ''));
  if (!match) return null;
  const [, whole = '', fraction = ''] = match;
  if (whole.length > 12) return null;
  const cents = Number(whole) * CENTS_PER_UNIT + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= MAX_AMOUNT_CENTS ? cents : null;
}

/** 用於表單預填。 */
export function centsToInput(cents: Cents): string {
  const whole = Math.trunc(cents / CENTS_PER_UNIT);
  const fraction = cents % CENTS_PER_UNIT;
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, '0')}`;
}

const formatters = new Map<number, Intl.NumberFormat>();
function formatter(fractionDigits: number): Intl.NumberFormat {
  let f = formatters.get(fractionDigits);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency: CURRENCY,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    formatters.set(fractionDigits, f);
  }
  return f;
}

/** 'HK$1,234' 或 'HK$1,234.50'；signed 時正數加 '+'。 */
export function formatHKD(cents: Cents, { signed = false } = {}): string {
  const abs = Math.abs(cents);
  const text = formatter(abs % CENTS_PER_UNIT === 0 ? 0 : 2).format(abs / CENTS_PER_UNIT);
  if (cents < 0) return `−${text}`;
  return signed && cents > 0 ? `+${text}` : text;
}
