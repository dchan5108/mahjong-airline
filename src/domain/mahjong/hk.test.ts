import { describe, expect, it } from 'vitest';
import { HK_DEFAULTS } from '../../config/mahjong/hk';
import { isBalanced, nearestClaimant } from './common';
import {
  type HkRules,
  hkFalseWinPayout,
  hkMultiPayout,
  hkMultiplier,
  hkMultiWinEnabled,
  hkNextDealer,
  hkPayout,
  hkPayoutTable,
  hkUnitFromCustom,
} from './hk';
import type { Seat } from './types';

/** 五一：u = $1 = 100 仙。 */
const rules = (over: Partial<HkRules> = {}): HkRules => ({
  unitMinor: 100,
  minFan: HK_DEFAULTS.minFan,
  capFan: HK_DEFAULTS.capFan,
  scale: HK_DEFAULTS.scale,
  pay: HK_DEFAULTS.pay,
  multiWin: HK_DEFAULTS.multiWin,
  drawKeepsDealer: HK_DEFAULTS.drawKeepsDealer,
  dealerBonusFan: HK_DEFAULTS.dealerBonusFan,
  ...over,
});

const deltas = (r: ReturnType<typeof hkPayout>) => {
  if (!r.ok) throw new Error(r.error);
  return r.deltas;
};

describe('hkMultiplier', () => {
  it('half spicy matches [W] table 0–13', () => {
    const table = Array.from({ length: 14 }, (_, f) => hkMultiplier(f, 'half'));
    expect(table).toEqual([1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384]);
  });
  it('full spicy doubles every fan', () => {
    expect([0, 1, 5, 10, 13].map((f) => hkMultiplier(f, 'full'))).toEqual([1, 2, 32, 1024, 8192]);
  });
});

describe('Q2 confirmed cases (五一、半辣上、3 番；winner = 0)', () => {
  it('半銃 出銃：discarder $8, other two $4 each, winner +$16', () => {
    const d = deltas(
      hkPayout(rules({ pay: 'half' }), {
        winner: 0,
        fan: 3,
        selfDraw: false,
        discarder: 1,
        dealer: 3,
      }),
    );
    expect(d).toEqual([1600, -800, -400, -400]);
  });
  it('全銃 出銃：discarder alone pays $16', () => {
    const d = deltas(
      hkPayout(rules({ pay: 'full' }), {
        winner: 0,
        fan: 3,
        selfDraw: false,
        discarder: 1,
        dealer: 3,
      }),
    );
    expect(d).toEqual([1600, -1600, 0, 0]);
  });
  it('自摸：each of three pays $8, winner +$24', () => {
    const d = deltas(hkPayout(rules(), { winner: 0, fan: 3, selfDraw: true, dealer: 3 }));
    expect(d).toEqual([2400, -800, -800, -800]);
  });
});

describe('[S] stake definitions at 雞糊 (0 番, 半銃)', () => {
  it.each([
    ['二五雞', 50, 25],
    ['五一', 100, 50],
    ['一二蚊', 200, 100],
  ])('%s: discarder %i, others %i each; self-draw each %i', (_, u, half) => {
    const r = rules({ unitMinor: u, minFan: 0, pay: 'half' });
    expect(
      deltas(hkPayout(r, { winner: 0, fan: 0, selfDraw: false, discarder: 2, dealer: 3 })),
    ).toEqual([u + 2 * half, -half, -u, -half]);
    expect(deltas(hkPayout(r, { winner: 0, fan: 0, selfDraw: true, dealer: 3 }))).toEqual([
      3 * u,
      -u,
      -u,
      -u,
    ]);
  });
});

describe('hkPayout limits', () => {
  it('rejects hands below 起糊', () => {
    expect(hkPayout(rules(), { winner: 0, fan: 2, selfDraw: true, dealer: 0 })).toEqual({
      ok: false,
      error: 'belowMinFan',
    });
  });
  it('caps at 爆棚', () => {
    const at10 = deltas(hkPayout(rules(), { winner: 0, fan: 10, selfDraw: true, dealer: 1 }));
    const at13 = deltas(hkPayout(rules(), { winner: 0, fan: 13, selfDraw: true, dealer: 1 }));
    expect(at13).toEqual(at10);
    expect(at10[1]).toBe(-100 * 128);
  });
  it('rejects missing or self discarder', () => {
    expect(hkPayout(rules(), { winner: 0, fan: 3, selfDraw: false, dealer: 0 }).ok).toBe(false);
    expect(
      hkPayout(rules(), { winner: 0, fan: 3, selfDraw: false, discarder: 0, dealer: 0 }).ok,
    ).toBe(false);
  });
  it('rejects 半銃 amounts that are not whole minor units', () => {
    const r = rules({ unitMinor: 1, minFan: 0, pay: 'half' });
    expect(hkPayout(r, { winner: 0, fan: 0, selfDraw: false, discarder: 1, dealer: 0 })).toEqual({
      ok: false,
      error: 'notInteger',
    });
  });
  it('every valid result sums to zero', () => {
    for (const pay of ['half', 'full'] as const)
      for (const scale of ['half', 'full'] as const)
        for (let fan = 3; fan <= 13; fan++)
          for (const winner of [0, 1, 2, 3] as Seat[])
            for (const selfDraw of [true, false]) {
              const discarder = ((winner + 1) % 4) as Seat;
              const r = hkPayout(rules({ pay, scale, dealerBonusFan: 1 }), {
                winner,
                fan,
                selfDraw,
                discarder,
                dealer: 0,
              });
              expect(r.ok && isBalanced(r.deltas)).toBe(true);
            }
  });
});

describe('莊家加番 (Q6、Q9)', () => {
  const r = rules({ dealerBonusFan: 1 });
  it('adds the bonus only when the dealer wins', () => {
    expect(deltas(hkPayout(r, { winner: 0, fan: 3, selfDraw: true, dealer: 0 }))[1]).toBe(-1600);
    expect(deltas(hkPayout(r, { winner: 0, fan: 3, selfDraw: true, dealer: 1 }))[1]).toBe(-800);
  });
  it('does not add the bonus when the dealer only pays', () => {
    expect(
      deltas(hkPayout(r, { winner: 0, fan: 3, selfDraw: false, discarder: 1, dealer: 1 })),
    ).toEqual([1600, -1600, 0, 0]);
  });
  it('is still capped at 爆棚', () => {
    expect(deltas(hkPayout(r, { winner: 0, fan: 10, selfDraw: true, dealer: 0 }))[1]).toBe(
      -100 * 128,
    );
  });
});

describe('一炮多響 (Q8、Q9)', () => {
  const multi = rules({ pay: 'full', multiWin: true });
  it('only allowed under 全銃 with the option on', () => {
    const win = {
      discarder: 0 as Seat,
      winners: [
        { seat: 1 as Seat, fan: 3 },
        { seat: 2 as Seat, fan: 3 },
      ],
      dealer: 3 as Seat,
    };
    expect(hkMultiPayout(rules({ pay: 'half', multiWin: true }), win)).toEqual({
      ok: false,
      error: 'multiWinNotAllowed',
    });
    expect(hkMultiPayout(rules({ pay: 'full', multiWin: false }), win).ok).toBe(false);
    expect(hkMultiWinEnabled({ pay: 'half', multiWin: true })).toBe(false);
    expect(hkMultiWinEnabled({ pay: 'full', multiWin: true })).toBe(true);
  });
  it('discarder pays each winner in full by their own fan; winners do not pay each other', () => {
    const r = hkMultiPayout(multi, {
      discarder: 0,
      winners: [
        { seat: 1, fan: 3 },
        { seat: 3, fan: 5 },
      ],
      dealer: 2,
    });
    expect(r).toEqual({ ok: true, deltas: [-(1600 + 4800), 1600, 0, 4800] });
  });
  it('three winners sum to zero', () => {
    const r = hkMultiPayout(multi, {
      discarder: 2,
      winners: [
        { seat: 0, fan: 3 },
        { seat: 1, fan: 4 },
        { seat: 3, fan: 10 },
      ],
      dealer: 0,
    });
    expect(r.ok && isBalanced(r.deltas)).toBe(true);
  });
  it('dealer bonus applies only to the dealer winner', () => {
    const r = hkMultiPayout(rules({ pay: 'full', multiWin: true, dealerBonusFan: 1 }), {
      discarder: 0,
      winners: [
        { seat: 1, fan: 3 },
        { seat: 2, fan: 3 },
      ],
      dealer: 2,
    });
    expect(r).toEqual({ ok: true, deltas: [-(1600 + 3200), 1600, 3200, 0] });
  });
  it('rejects invalid winners', () => {
    const bad = (winners: { seat: Seat; fan: number }[]) =>
      hkMultiPayout(multi, { discarder: 0, winners, dealer: 0 });
    expect(bad([{ seat: 1, fan: 3 }]).ok).toBe(false);
    expect(
      bad([
        { seat: 1, fan: 3 },
        { seat: 1, fan: 3 },
      ]).ok,
    ).toBe(false);
    expect(
      bad([
        { seat: 0, fan: 3 },
        { seat: 1, fan: 3 },
      ]).ok,
    ).toBe(false);
    expect(
      bad([
        { seat: 1, fan: 2 },
        { seat: 2, fan: 3 },
      ]),
    ).toEqual({ ok: false, error: 'belowMinFan' });
  });
});

describe('截糊 (Q5)', () => {
  it('picks the nearest claimant after the discarder in draw order', () => {
    expect(nearestClaimant(0, [3, 2])).toBe(2);
    expect(nearestClaimant(2, [1, 0])).toBe(0);
    expect(nearestClaimant(3, [2, 1])).toBe(1);
    expect(nearestClaimant(1, [])).toBeNull();
  });
});

describe('hkNextDealer', () => {
  const s = { dealer: 1 as Seat, streak: 2 };
  it('dealer win keeps dealer', () => {
    expect(hkNextDealer(rules(), s, { kind: 'win', winners: [1] })).toEqual({
      dealer: 1,
      streak: 3,
    });
  });
  it('other win passes to next seat', () => {
    expect(hkNextDealer(rules(), s, { kind: 'win', winners: [3] })).toEqual({
      dealer: 2,
      streak: 0,
    });
    expect(hkNextDealer(rules(), { dealer: 3, streak: 0 }, { kind: 'win', winners: [0] })).toEqual({
      dealer: 0,
      streak: 0,
    });
  });
  it('一炮多響 keeps dealer when dealer is among winners', () => {
    expect(hkNextDealer(rules(), s, { kind: 'win', winners: [0, 1] })).toEqual({
      dealer: 1,
      streak: 3,
    });
    expect(hkNextDealer(rules(), s, { kind: 'win', winners: [0, 2] })).toEqual({
      dealer: 2,
      streak: 0,
    });
  });
  it('draw follows 流局連莊 setting', () => {
    expect(hkNextDealer(rules(), s, { kind: 'draw' })).toEqual({ dealer: 1, streak: 3 });
    expect(hkNextDealer(rules({ drawKeepsDealer: false }), s, { kind: 'draw' })).toEqual({
      dealer: 2,
      streak: 0,
    });
  });
});

describe('hkUnitFromCustom', () => {
  it('derives u from a self-draw amount', () => {
    // $12 = 3 番 自摸每家（半辣上 ×8）→ u = $1.50
    expect(hkUnitFromCustom(rules(), { amountMinor: 1200, fan: 3, role: 'selfDrawEach' })).toBe(
      150,
    );
  });
  it('derives u from the discarder amount under each 出銃 system', () => {
    expect(
      hkUnitFromCustom(rules({ pay: 'full' }), { amountMinor: 1600, fan: 3, role: 'discarder' }),
    ).toBe(100);
    expect(
      hkUnitFromCustom(rules({ pay: 'half' }), { amountMinor: 800, fan: 3, role: 'discarder' }),
    ).toBe(100);
  });
  it('returns null when not divisible', () => {
    expect(
      hkUnitFromCustom(rules(), { amountMinor: 1001, fan: 3, role: 'selfDrawEach' }),
    ).toBeNull();
    expect(hkUnitFromCustom(rules(), { amountMinor: 0, fan: 3, role: 'selfDrawEach' })).toBeNull();
  });
});

describe('hkPayoutTable', () => {
  it('lists 起糊 to 爆棚 for 全銃', () => {
    const rows = hkPayoutTable(rules());
    expect(rows.map((r) => r.fan)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    expect(rows[0]).toEqual({
      fan: 3,
      multiplier: 8,
      selfDrawEach: 800,
      selfDrawTotal: 2400,
      discarder: 1600,
      othersEach: null,
    });
  });
  it('shows others for 半銃', () => {
    expect(hkPayoutTable(rules({ pay: 'half' }))[0]).toMatchObject({
      discarder: 800,
      othersEach: 400,
    });
  });
});

describe('hkFalseWinPayout（詐糊：賠三家，每家當自摸爆棚）', () => {
  it('五一 半辣上 10 番爆棚：每家 HK$128', () => {
    expect(deltas(hkFalseWinPayout(rules(), 2))).toEqual([12800, 12800, -38400, 12800]);
  });
  it('辣辣上：每家 2^爆棚 × u', () => {
    expect(deltas(hkFalseWinPayout(rules({ scale: 'full', capFan: 8 }), 0))).toEqual([
      -76800, 25600, 25600, 25600,
    ]);
  });
  it('不計莊家加番', () => {
    const r = deltas(hkFalseWinPayout(rules({ dealerBonusFan: 1 }), 1));
    expect(r).toEqual([12800, -38400, 12800, 12800]);
    expect(isBalanced(r)).toBe(true);
  });
});
