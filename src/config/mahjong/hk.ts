/**
 * 香港麻雀規則常數。來源見 docs/phase0/v1-design.md §3、§4.1。
 * [W] en.wikipedia Hong Kong mahjong scoring rules；[S] 星島 注碼定義。
 */

/** 半辣上倍數（0–13 番）：4 番以下每番加倍，之後每兩番加倍，單數番為前一級 × 1.5。[W] */
export const HK_HALF_SPICY = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384] as const;
export const HK_MAX_FAN = HK_HALF_SPICY.length - 1;
/** 番數快捷鍵（只顯示起糊至爆棚之間）。 */
export const HK_QUICK_FAN = [3, 4, 5, 6, 7, 8, 9, 10] as const;

/**
 * 有出處的注碼 [S]：u = 雞糊（0 番）時出銃者所付金額，以「分（元的百分之一）」表示，
 * 由 domain 按貨幣換成最小單位；不能以整數表示的（例如 TWD 0.5 元）不提供。
 */
export const HK_STAKES = [
  { id: 'two-five', centiUnits: 50 },
  { id: 'five-one', centiUnits: 100 },
  { id: 'one-two', centiUnits: 200 },
] as const;
export type HkStakeId = (typeof HK_STAKES)[number]['id'];

/** V1 預設值（Q1、Q5、Q6）：全部可修改。 */
export const HK_DEFAULTS = {
  stake: 'five-one' as HkStakeId,
  minFan: 3,
  capFan: 10,
  scale: 'half' as const,
  pay: 'full' as const,
  multiWin: false,
  drawKeepsDealer: true,
  dealerBonusFan: 0,
};

/** 開啟莊家加番時的番數（Q6：只套用於莊家本人食糊）。 */
export const HK_DEALER_BONUS_FAN = 1;
/** 莊家加番上限（備份驗證用）。 */
export const HK_MAX_DEALER_BONUS_FAN = 3;
