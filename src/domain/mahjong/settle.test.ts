import { describe, expect, it } from 'vitest';
import { settle } from './settle';
import type { Deltas } from './types';

function apply(balances: Deltas, transfers: ReturnType<typeof settle>): number[] {
  const b = [...balances];
  for (const t of transfers) {
    b[t.from] = (b[t.from] ?? 0) + t.amount;
    b[t.to] = (b[t.to] ?? 0) - t.amount;
  }
  return b;
}

describe('settle', () => {
  it.each<[Deltas, number]>([
    [[0, 0, 0, 0], 0],
    [[500, -500, 0, 0], 1],
    [[1200, -400, 800, -1600], 3],
    [[300, -300, 700, -700], 2], // 兩對獨立互抵
    [[900, -300, -300, -300], 3],
  ])('%j settles with %i transfers', (balances, count) => {
    const t = settle(balances);
    expect(t).toHaveLength(count);
    expect(apply(balances, t)).toEqual([0, 0, 0, 0]);
    expect(t.every((x) => x.amount > 0 && Number.isSafeInteger(x.amount))).toBe(true);
  });

  it('never needs more than 3 transfers for 4 players', () => {
    for (let a = -5; a <= 5; a++)
      for (let b = -5; b <= 5; b++)
        for (let c = -5; c <= 5; c++) {
          const bal: Deltas = [a * 100, b * 100, c * 100, -(a + b + c) * 100 + 0];
          const t = settle(bal);
          expect(t.length).toBeLessThanOrEqual(3);
          expect(apply(bal, t)).toEqual([0, 0, 0, 0]);
        }
  });
});
