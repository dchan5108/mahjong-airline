import type { Destination, MahjongRecord, ResultType } from './types';

let seq = 0;
/** 測試用虛構紀錄，不含任何真實個人資料。 */
export function rec(date: string, result: ResultType, amountCents: number): MahjongRecord {
  seq += 1;
  return { id: `r${seq}`, date, result, amountCents, createdAt: seq, updatedAt: seq };
}

export function dest(id: string, budgetCents: number, days = 5): Destination {
  return { id, name: id, days, budgetCents };
}
