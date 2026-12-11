/** 牌局貨幣。每個牌局只用一種貨幣；不作換算。 */
export const MAHJONG_CURRENCIES = ['HKD', 'AUD', 'TWD'] as const;
export type MahjongCurrency = (typeof MAHJONG_CURRENCIES)[number];

/** 每一元等於幾個最小單位（HKD／AUD：仙；TWD：元）。 */
export const MINOR_PER_UNIT: Record<MahjongCurrency, number> = { HKD: 100, AUD: 100, TWD: 1 };
