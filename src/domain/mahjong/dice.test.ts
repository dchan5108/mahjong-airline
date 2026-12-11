import { describe, expect, it } from 'vitest';
import { rollDice, seatFromDice } from './dice';

describe('dice', () => {
  it('rolls three 1–6 dice', () => {
    expect(rollDice(() => 0)).toEqual([1, 1, 1]);
    expect(rollDice(() => 0.9999)).toEqual([6, 6, 6]);
    const roll = rollDice();
    expect(roll).toHaveLength(3);
    for (const d of roll) expect(d >= 1 && d <= 6).toBe(true);
  });

  it('counts from the starting seat (itself = 1) towards 下家', () => {
    expect(seatFromDice(1, 0)).toBe(0);
    expect(seatFromDice(2, 0)).toBe(1);
    expect(seatFromDice(4, 0)).toBe(3);
    expect(seatFromDice(5, 0)).toBe(0);
    expect(seatFromDice(18, 2)).toBe(3);
  });
});
