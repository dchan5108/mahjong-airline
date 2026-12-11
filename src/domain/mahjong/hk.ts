/**
 * 香港麻雀賠付（V1 產品枱規，見 docs/phase0/v1-design.md §0、§4.1）。
 * u = 雞糊時出銃者所付金額；S = u × 倍數[min(番, 爆棚)]。
 * 半銃：出銃者 S、其他兩家各 S/2；全銃：出銃者 2S；自摸：三家各 S。
 */
import { HK_HALF_SPICY, HK_MAX_FAN } from '../../config/mahjong/hk';
import { advanceDealer, done, type RoundOutcome, transfer, zeroDeltas } from './common';
import type { DealerState, PayResult, Seat } from './types';

export type HkScale = 'half' | 'full'; // 半辣上／辣辣上
export type HkPay = 'half' | 'full'; // 半銃／全銃

export interface HkRules {
  unitMinor: number;
  minFan: number;
  capFan: number;
  scale: HkScale;
  pay: HkPay;
  /** 一炮多響；只在全銃制有效（Q8）。 */
  multiWin: boolean;
  /** 流局連莊（Q5）。 */
  drawKeepsDealer: boolean;
  /** 莊家加番：0 = 關閉；只加給莊家本人食糊（Q6、Q9）。 */
  dealerBonusFan: number;
}

export interface HkWin {
  winner: Seat;
  fan: number;
  selfDraw: boolean;
  discarder?: Seat;
  dealer: Seat;
}

export interface HkMultiWin {
  discarder: Seat;
  winners: readonly { seat: Seat; fan: number }[];
  dealer: Seat;
}

export function hkMultiplier(fan: number, scale: HkScale): number {
  const f = Math.max(0, Math.min(Math.trunc(fan), HK_MAX_FAN));
  if (scale === 'full') return 2 ** f;
  const m = HK_HALF_SPICY[f];
  if (m === undefined) throw new RangeError(`fan ${f} out of range`);
  return m;
}

/** 計費番數：手牌番數（+ 莊家加番，只限莊家食糊），上限為爆棚。 */
export function hkBilledFan(rules: HkRules, fan: number, winnerIsDealer: boolean): number {
  const bonus = winnerIsDealer ? rules.dealerBonusFan : 0;
  return Math.min(fan + bonus, rules.capFan);
}

/** S：自摸時每家所付；半銃時出銃者所付。 */
export function hkBase(rules: HkRules, fan: number, winnerIsDealer: boolean): number {
  return rules.unitMinor * hkMultiplier(hkBilledFan(rules, fan, winnerIsDealer), rules.scale);
}

export function hkPayout(rules: HkRules, win: HkWin): PayResult {
  if (win.fan < rules.minFan) return { ok: false, error: 'belowMinFan' };
  const S = hkBase(rules, win.fan, win.winner === win.dealer);
  const d = zeroDeltas();
  const others = ([0, 1, 2, 3] as Seat[]).filter((s) => s !== win.winner);

  if (win.selfDraw) {
    for (const s of others) transfer(d, s, win.winner, S);
    return done(d);
  }
  if (win.discarder === undefined || win.discarder === win.winner)
    return { ok: false, error: 'invalidSeats' };
  if (rules.pay === 'full') {
    transfer(d, win.discarder, win.winner, 2 * S);
    return done(d);
  }
  for (const s of others) {
    const ok = transfer(d, s, win.winner, s === win.discarder ? S : S / 2);
    if (!ok) return { ok: false, error: 'notInteger' };
  }
  return done(d);
}

/**
 * 詐糊（使用者確認，2026-12-11）：詐糊者賠另外三家，每家當自摸爆棚（S at capFan，不計莊家加番）。
 */
export function hkFalseWinPayout(rules: HkRules, faulty: Seat): PayResult {
  const S = rules.unitMinor * hkMultiplier(rules.capFan, rules.scale);
  const d = zeroDeltas();
  for (const s of [0, 1, 2, 3] as Seat[]) if (s !== faulty) transfer(d, faulty, s, S);
  return done(d);
}

/**
 * 一炮多響（Q8、Q9）：只限全銃制；出銃者按每位食糊者的計費番數分別付全數（2S），
 * 食糊者之間不互相支付；莊家加番只加給莊家本人。
 */
export function hkMultiPayout(rules: HkRules, win: HkMultiWin): PayResult {
  if (rules.pay !== 'full' || !rules.multiWin) return { ok: false, error: 'multiWinNotAllowed' };
  const seats = win.winners.map((w) => w.seat);
  if (seats.length < 2 || new Set(seats).size !== seats.length || seats.includes(win.discarder))
    return { ok: false, error: 'invalidSeats' };
  if (win.winners.some((w) => w.fan < rules.minFan)) return { ok: false, error: 'belowMinFan' };
  const d = zeroDeltas();
  for (const w of win.winners) {
    transfer(d, win.discarder, w.seat, 2 * hkBase(rules, w.fan, w.seat === win.dealer));
  }
  return done(d);
}

/** 莊家食糊（包括一炮多響時莊家是其中一位）→ 連莊；流局按設定；否則下家做莊。 */
export function hkNextDealer(
  rules: HkRules,
  state: DealerState,
  outcome: RoundOutcome,
): DealerState {
  const keep =
    outcome.kind === 'draw' ? rules.drawKeepsDealer : outcome.winners.includes(state.dealer);
  return advanceDealer(state, keep);
}

export type HkCustomRole = 'discarder' | 'selfDrawEach';

/**
 * 自訂注碼：由「某番數時某角色付多少」反推 u。
 * discarder = 出銃者在目前出銃制度下所付；不能整除時回傳 null（Q3）。
 */
export function hkUnitFromCustom(
  rules: Pick<HkRules, 'scale' | 'pay' | 'capFan'>,
  input: { amountMinor: number; fan: number; role: HkCustomRole },
): number | null {
  const factor = input.role === 'discarder' && rules.pay === 'full' ? 2 : 1;
  const divisor = hkMultiplier(Math.min(input.fan, rules.capFan), rules.scale) * factor;
  const unit = input.amountMinor / divisor;
  return Number.isSafeInteger(unit) && unit > 0 ? unit : null;
}

export interface HkPayoutRow {
  fan: number;
  multiplier: number;
  selfDrawEach: number;
  selfDrawTotal: number;
  discarder: number;
  /** 半銃時其他兩家各付；全銃為 null。 */
  othersEach: number | null;
}

/** 賠付表：起糊至爆棚（不含莊家加番）。 */
export function hkPayoutTable(rules: HkRules): HkPayoutRow[] {
  const rows: HkPayoutRow[] = [];
  for (let fan = rules.minFan; fan <= rules.capFan; fan++) {
    const S = hkBase(rules, fan, false);
    rows.push({
      fan,
      multiplier: hkMultiplier(fan, rules.scale),
      selfDrawEach: S,
      selfDrawTotal: 3 * S,
      discarder: rules.pay === 'full' ? 2 * S : S,
      othersEach: rules.pay === 'full' ? null : S / 2,
    });
  }
  return rows;
}

/** 有效設定：半銃制強制截糊（Q8）。 */
export function hkMultiWinEnabled(rules: Pick<HkRules, 'pay' | 'multiWin'>): boolean {
  return rules.pay === 'full' && rules.multiWin;
}
