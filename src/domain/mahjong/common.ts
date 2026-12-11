import type { DealerState, Deltas, PayResult, Seat } from './types';

export const zeroDeltas = (): Deltas => [0, 0, 0, 0];

export const nextSeat = (seat: Seat, steps = 1): Seat => ((seat + steps) % 4) as Seat;

/** 防呆：每局寫入前必須加總為 0，且全部為整數。 */
export function isBalanced(deltas: Deltas): boolean {
  return deltas.every(Number.isSafeInteger) && deltas.reduce((a, b) => a + b, 0) === 0;
}

/** 付款方 → 收款方；金額不是整數時整局無效。 */
export function transfer(deltas: Deltas, from: Seat, to: Seat, amount: number): boolean {
  if (!Number.isSafeInteger(amount) || amount < 0) return false;
  deltas[from] -= amount;
  deltas[to] += amount;
  return true;
}

export function done(deltas: Deltas): PayResult {
  return isBalanced(deltas) ? { ok: true, deltas } : { ok: false, error: 'notInteger' };
}

/**
 * 截糊：多人同時食同一隻牌時，由出銃者下家起按摸牌次序最近的一位食糊（Q5；台灣同樣做法 [B]）。
 * 沒有合資格食糊者時回傳 null。
 */
export function nearestClaimant(discarder: Seat, claimants: readonly Seat[]): Seat | null {
  for (let step = 1; step <= 3; step++) {
    const seat = nextSeat(discarder, step);
    if (claimants.includes(seat)) return seat;
  }
  return null;
}

/** keep = 連莊（streak + 1）；否則下家做莊，streak 歸 0。 */
export function advanceDealer(state: DealerState, keep: boolean): DealerState {
  return keep
    ? { dealer: state.dealer, streak: state.streak + 1 }
    : { dealer: nextSeat(state.dealer), streak: 0 };
}

export type RoundOutcome = { kind: 'win'; winners: readonly Seat[] } | { kind: 'draw' };
