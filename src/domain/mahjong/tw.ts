/**
 * 台灣麻將賠付（[B]；見 docs/phase0/v1-design.md §0 Q4、§4.2）。
 * P = 底 + 台數 × 每台。放槍：放槍者付 P；自摸：三家各付 P。
 * 莊家相關的付款（莊家胡、莊家放槍、閒家自摸時莊家那一份）另加 (1 + 2N) 台，N = 連莊次數。
 * 台數上限只限手牌台數，不包括莊家及連莊台。
 */
import { advanceDealer, done, type RoundOutcome, transfer, zeroDeltas } from './common';
import type { DealerState, PayResult, Seat } from './types';

export interface TwRules {
  baseMinor: number;
  perTaiMinor: number;
  /** 0 = 不設上限 */
  capTai: number;
  /** 詐胡台數 N；未設定時跟上限（上限為 0 則不能記詐胡）。 */
  falseWinTai?: number;
}

export interface TwWin {
  winner: Seat;
  tai: number;
  selfDraw: boolean;
  discarder?: Seat;
  dealer: Seat;
  streak: number;
}

/** 莊家及連莊台：1 + 2N（連 N 拉 N）。 */
export const twDealerTai = (streak: number): number => 1 + 2 * streak;

export function twBilledTai(rules: TwRules, tai: number): number {
  return rules.capTai > 0 ? Math.min(tai, rules.capTai) : tai;
}

/** 一筆付款：payer → winner。 */
export function twPayment(rules: TwRules, win: TwWin, payer: Seat): number {
  const involvesDealer = payer === win.dealer || win.winner === win.dealer;
  const tai = twBilledTai(rules, win.tai) + (involvesDealer ? twDealerTai(win.streak) : 0);
  return rules.baseMinor + tai * rules.perTaiMinor;
}

export function twPayout(rules: TwRules, win: TwWin): PayResult {
  if (win.tai < 0 || win.streak < 0) return { ok: false, error: 'invalidSeats' };
  const d = zeroDeltas();
  if (win.selfDraw) {
    for (const s of [0, 1, 2, 3] as Seat[])
      if (s !== win.winner) transfer(d, s, win.winner, twPayment(rules, win, s));
    return done(d);
  }
  if (win.discarder === undefined || win.discarder === win.winner)
    return { ok: false, error: 'invalidSeats' };
  transfer(d, win.discarder, win.winner, twPayment(rules, win, win.discarder));
  return done(d);
}

/** 詐胡台數 N：已設定的值，否則跟台數上限；兩者皆無 → null（不能記詐胡）。 */
export function twFalseWinTai(rules: TwRules): number | null {
  if (rules.falseWinTai !== undefined) return rules.falseWinTai;
  return rules.capTai > 0 ? rules.capTai : null;
}

/**
 * 詐胡（使用者確認，2026-12-11）：詐胡者賠另外三家，每家「底＋N 台」；
 * 涉及莊家（莊家詐胡或收款者為莊家）加莊家台／連莊台 1+2N，即等同該家自摸 N 台由詐胡者付。
 */
export function twFalseWinPayout(
  rules: TwRules,
  input: { faulty: Seat; dealer: Seat; streak: number },
): PayResult {
  const tai = twFalseWinTai(rules);
  if (tai === null) return { ok: false, error: 'falseWinTaiMissing' };
  const d = zeroDeltas();
  for (const s of [0, 1, 2, 3] as Seat[]) {
    if (s === input.faulty) continue;
    const win = { winner: s, tai, selfDraw: true, dealer: input.dealer, streak: input.streak };
    transfer(d, input.faulty, s, twPayment(rules, win, input.faulty));
  }
  return done(d);
}

/** 莊家胡牌或流局 → 連莊；否則下家做莊。 */
export function twNextDealer(state: DealerState, outcome: RoundOutcome): DealerState {
  const keep = outcome.kind === 'draw' || outcome.winners.includes(state.dealer);
  return advanceDealer(state, keep);
}

/** 賠付表：閒家之間的付款（不含莊家台）。 */
export function twPayoutTable(rules: TwRules, tais: readonly number[]) {
  return tais.map((tai) => ({
    tai,
    amount: rules.baseMinor + twBilledTai(rules, tai) * rules.perTaiMinor,
  }));
}
