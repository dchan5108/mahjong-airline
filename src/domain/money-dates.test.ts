import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT_CENTS } from '../config/app';
import { isValidISODate, todayHK } from './dates';
import { centsToInput, formatHKD, parseAmountToCents } from './money';

describe('parseAmountToCents', () => {
  it('parses whole and decimal amounts without float error', () => {
    expect(parseAmountToCents('500')).toBe(50000);
    expect(parseAmountToCents('0.1')).toBe(10);
    expect(parseAmountToCents('19.99')).toBe(1999);
    expect(parseAmountToCents('1,234.5')).toBe(123450);
  });
  it('rejects invalid input', () => {
    for (const bad of ['', 'abc', '-5', '1.234', '1e5', '.5'])
      expect(parseAmountToCents(bad)).toBeNull();
  });
  it('enforces the maximum and safe integers', () => {
    expect(parseAmountToCents('10000000')).toBe(MAX_AMOUNT_CENTS);
    expect(parseAmountToCents('10000000.01')).toBeNull();
    expect(parseAmountToCents('99999999999999999999')).toBeNull();
  });
  it('round-trips to form input', () => {
    expect(centsToInput(1999)).toBe('19.99');
    expect(centsToInput(50000)).toBe('500');
    expect(centsToInput(105)).toBe('1.05');
  });
  it('formats HKD', () => {
    expect(formatHKD(240000000)).toBe('HK$2,400,000');
    expect(formatHKD(-1050)).toBe('−HK$10.50');
    expect(formatHKD(500, { signed: true })).toBe('+HK$5');
  });
});

describe('dates', () => {
  it('uses Hong Kong calendar day', () => {
    expect(todayHK(new Date('2026-01-31T15:59:00Z'))).toBe('2026-01-31');
    expect(todayHK(new Date('2026-01-31T16:00:00Z'))).toBe('2026-02-01');
  });
  it('rejects impossible dates', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('26-01-01')).toBe(false);
  });
});
