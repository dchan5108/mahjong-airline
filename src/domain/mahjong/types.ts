/** 座位 0–3，按摸牌次序（0 的下家是 1）。 */
export type Seat = 0 | 1 | 2 | 3;
export const SEATS: readonly Seat[] = [0, 1, 2, 3];

/** 每家本局收付（最小單位），加總必定為 0。 */
export type Deltas = [number, number, number, number];

export type PayError =
  | 'belowMinFan' // 未達起糊
  | 'invalidSeats' // 出銃者缺少／等於食糊者，或食糊者重複
  | 'multiWinNotAllowed' // 半銃制或未開啟一炮多響
  | 'notInteger' // 金額不能以整數最小單位表示
  | 'falseWinTaiMissing'; // 台灣：未設詐胡台數又冇台數上限

export type PayResult = { ok: true; deltas: Deltas } | { ok: false; error: PayError };

/** 莊家狀態：streak = 連莊次數 N（新莊家為 0）。 */
export interface DealerState {
  dealer: Seat;
  streak: number;
}
