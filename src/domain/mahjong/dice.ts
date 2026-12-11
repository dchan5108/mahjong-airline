import { DICE_COUNT, DICE_FACES } from '../../config/mahjong/dice';
import { nextSeat } from './common';
import type { Seat } from './types';

/** rand 回傳 [0, 1)；預設用 crypto。 */
export type Rand = () => number;

export const cryptoRand: Rand = () => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 0) / 2 ** 32;
};

export function rollDice(rand: Rand = cryptoRand): number[] {
  return Array.from({ length: DICE_COUNT }, () => 1 + Math.floor(rand() * DICE_FACES));
}

/** 由 from 數起（from 本身 = 1），按摸牌次序（下家方向）數到 total。 */
export const seatFromDice = (total: number, from: Seat): Seat => nextSeat(from, (total - 1) % 4);
