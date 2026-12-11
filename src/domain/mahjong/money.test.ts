import { describe, expect, it } from 'vitest';
import { centiUnitsToMinor, formatMinor, parseToMinor } from './money';

describe('formatMinor', () => {
  it('formats each currency with its own minor unit', () => {
    expect(formatMinor(2400, 'HKD')).toContain('24');
    expect(formatMinor(2400, 'HKD')).not.toContain('.');
    expect(formatMinor(25, 'AUD')).toContain('0.25');
    expect(formatMinor(180, 'TWD')).toContain('180');
  });
  it('signs', () => {
    expect(formatMinor(-800, 'HKD').startsWith('−')).toBe(true);
    expect(formatMinor(800, 'HKD', { signed: true }).startsWith('+')).toBe(true);
    expect(formatMinor(0, 'HKD', { signed: true }).startsWith('+')).toBe(false);
  });
});

describe('parseToMinor', () => {
  it('parses cents for HKD/AUD and whole dollars for TWD', () => {
    expect(parseToMinor('12', 'HKD')).toBe(1200);
    expect(parseToMinor('1.5', 'AUD')).toBe(150);
    expect(parseToMinor('300', 'TWD')).toBe(300);
    expect(parseToMinor('300.5', 'TWD')).toBeNull();
    expect(parseToMinor('abc', 'HKD')).toBeNull();
  });
});

describe('centiUnitsToMinor', () => {
  it('converts stake units and rejects fractional TWD', () => {
    expect(centiUnitsToMinor(50, 'HKD')).toBe(50);
    expect(centiUnitsToMinor(100, 'TWD')).toBe(1);
    expect(centiUnitsToMinor(50, 'TWD')).toBeNull();
  });
});
