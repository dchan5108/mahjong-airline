/**
 * 牌局寫入飛行紀錄（Q7）：以「我」的最終淨輸贏建立一筆普通紀錄。
 * HKD 牌局直接用淨輸贏（HKD 最小單位 = 仙）；AUD／TWD 由使用者手動輸入港幣金額，不做匯率。
 */
import type { MahjongRecord } from '../types';
import { type Game, type PlayerIndex, replay } from './game';

export type LedgerEntry = Pick<MahjongRecord, 'result' | 'amountCents' | 'source'>;
export type LedgerError = 'hkdRequired';

/** 「我」的最終淨輸贏（原始貨幣最小單位）。 */
export function myNet(game: Pick<Game, 'rules' | 'initialDealer' | 'rounds'>, me: PlayerIndex) {
  return replay(game).scores[me];
}

/**
 * hkdCents：非 HKD 牌局手動輸入的港幣金額（正數，仙）；HKD 牌局忽略。
 * 打和（淨輸贏 0）一律寫入 draw、金額 0。
 */
export function ledgerEntry(
  game: Pick<Game, 'id' | 'rules' | 'initialDealer' | 'rounds'>,
  me: PlayerIndex,
  hkdCents?: number | null,
): { ok: true; entry: LedgerEntry } | { ok: false; error: LedgerError } {
  const net = myNet(game, me);
  const { currency } = game.rules;
  const source = { gameId: game.id, currency, netMinor: net };
  if (net === 0) return { ok: true, entry: { result: 'draw', amountCents: 0, source } };
  const amountCents = currency === 'HKD' ? Math.abs(net) : hkdCents;
  if (!amountCents || amountCents <= 0) return { ok: false, error: 'hkdRequired' };
  return { ok: true, entry: { result: net > 0 ? 'win' : 'loss', amountCents, source } };
}
