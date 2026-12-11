import { describe, expect, it } from 'vitest';
import { isBalanced } from './common';
import { type TwRules, twDealerTai, twNextDealer, twPayout, twPayoutTable } from './tw';
import type { Seat } from './types';

/** 100/20（TWD 最小單位 = 1 元）。 */
const rules: TwRules = { baseMinor: 100, perTaiMinor: 20, capTai: 0 };

const deltas = (r: ReturnType<typeof twPayout>) => {
  if (!r.ok) throw new Error(r.error);
  return r.deltas;
};

describe('twPayout (P = 底 + 台 × 每台)', () => {
  it('non-dealer wins from non-dealer: discarder pays P', () => {
    expect(
      deltas(
        twPayout(rules, { winner: 1, tai: 3, selfDraw: false, discarder: 2, dealer: 0, streak: 0 }),
      ),
    ).toEqual([0, 160, -160, 0]);
  });
  it('dealer wins by discard: +1 台 (N = 0)', () => {
    expect(
      deltas(
        twPayout(rules, { winner: 0, tai: 3, selfDraw: false, discarder: 2, dealer: 0, streak: 0 }),
      ),
    ).toEqual([180, 0, -180, 0]);
  });
  it('dealer discards: dealer pays the extra', () => {
    expect(
      deltas(
        twPayout(rules, { winner: 1, tai: 3, selfDraw: false, discarder: 0, dealer: 0, streak: 2 }),
      ),
    ).toEqual([-(100 + (3 + 5) * 20), 260, 0, 0]);
  });
  it('連 N 拉 N = 2N + 1 台', () => {
    expect([0, 1, 2, 3].map(twDealerTai)).toEqual([1, 3, 5, 7]);
  });
  it('non-dealer self-draw: only the dealer pays the extra (Q4)', () => {
    expect(
      deltas(twPayout(rules, { winner: 2, tai: 2, selfDraw: true, dealer: 0, streak: 1 })),
    ).toEqual([-(100 + 5 * 20), -140, 200 + 140 + 140, -140]);
  });
  it('dealer self-draw: all three pay the extra', () => {
    expect(
      deltas(twPayout(rules, { winner: 0, tai: 2, selfDraw: true, dealer: 0, streak: 0 })),
    ).toEqual([480, -160, -160, -160]);
  });
  it('cap applies to hand 台 only, not dealer 台', () => {
    const capped: TwRules = { ...rules, capTai: 8 };
    expect(
      deltas(
        twPayout(capped, {
          winner: 0,
          tai: 16,
          selfDraw: false,
          discarder: 1,
          dealer: 0,
          streak: 0,
        }),
      ),
    ).toEqual([100 + 9 * 20, -(100 + 9 * 20), 0, 0]);
  });
  it('rejects invalid discarder', () => {
    expect(twPayout(rules, { winner: 1, tai: 1, selfDraw: false, dealer: 0, streak: 0 }).ok).toBe(
      false,
    );
    expect(
      twPayout(rules, { winner: 1, tai: 1, selfDraw: false, discarder: 1, dealer: 0, streak: 0 })
        .ok,
    ).toBe(false);
  });
  it('every result sums to zero', () => {
    for (let tai = 0; tai <= 32; tai += 4)
      for (const winner of [0, 1, 2, 3] as Seat[])
        for (const dealer of [0, 1, 2, 3] as Seat[])
          for (const selfDraw of [true, false])
            for (const streak of [0, 1, 3]) {
              const r = twPayout(rules, {
                winner,
                tai,
                selfDraw,
                discarder: ((winner + 2) % 4) as Seat,
                dealer,
                streak,
              });
              expect(r.ok && isBalanced(r.deltas)).toBe(true);
            }
  });
});

describe('twNextDealer', () => {
  const s = { dealer: 2 as Seat, streak: 1 };
  it('dealer win or draw keeps dealer', () => {
    expect(twNextDealer(s, { kind: 'win', winners: [2] })).toEqual({ dealer: 2, streak: 2 });
    expect(twNextDealer(s, { kind: 'draw' })).toEqual({ dealer: 2, streak: 2 });
  });
  it('other win passes to next seat and resets N', () => {
    expect(twNextDealer(s, { kind: 'win', winners: [0] })).toEqual({ dealer: 3, streak: 0 });
  });
});

describe('twPayoutTable', () => {
  it('lists non-dealer payments', () => {
    expect(twPayoutTable(rules, [1, 4, 8])).toEqual([
      { tai: 1, amount: 120 },
      { tai: 4, amount: 180 },
      { tai: 8, amount: 260 },
    ]);
  });
});
