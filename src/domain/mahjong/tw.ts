/**
 * 台灣麻將（港式）賠付：來源 twmahjong.com，以「番」計（內部變數沿用 tai 命名）。
 * P = 底 + 番數 × 每番。放槍：放槍者付 P；自摸：三家各付 P。
 * 莊家相關的付款（莊家胡、莊家放槍、閒家自摸時莊家那一份）另加 (1 + 2N) 番，N = 連莊次數。
 * 番數上限只限手牌番數，不包括莊家及連莊番。
 */
import { TW_FALSE_WIN_FAN } from '../../config/mahjong/tw';
import { advanceDealer, done, type RoundOutcome, transfer, zeroDeltas } from './common';
import type { DealerState, PayResult, Seat } from './types';

export interface TwRules {
  baseMinor: number;
  perTaiMinor: number;
  /** 0 = 不設上限 */
  capTai: number;
  /** 詐胡番數 N；未設定時用預設（30 番，有上限就跟上限）。 */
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

/** 莊家及連莊番：1 + 2N（連 N 加 2N+1 番）。 */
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

/** 預設詐胡番數：30 番；有番數上限而上限較細就跟上限。 */
export const twDefaultFalseWinTai = (capTai: number): number =>
  capTai > 0 ? Math.min(capTai, TW_FALSE_WIN_FAN) : TW_FALSE_WIN_FAN;

/** 詐胡番數 N：已設定的值，否則用預設。 */
export function twFalseWinTai(rules: TwRules): number {
  return rules.falseWinTai ?? twDefaultFalseWinTai(rules.capTai);
}

/**
 * 詐胡：詐胡者賠另外三家，每家「底＋N 番」（來源預設 30 番）；
 * 涉及莊家（莊家詐胡或收款者為莊家）加莊家／連莊番 1+2N，即等同該家自摸 N 番由詐胡者付。
 */
export function twFalseWinPayout(
  rules: TwRules,
  input: { faulty: Seat; dealer: Seat; streak: number },
): PayResult {
  const tai = twFalseWinTai(rules);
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

/** 賠付表：閒家之間的付款（不含莊家番）。 */
export function twPayoutTable(rules: TwRules, tais: readonly number[]) {
  return tais.map((tai) => ({
    tai,
    amount: rules.baseMinor + twBilledTai(rules, tai) * rules.perTaiMinor,
  }));
}
