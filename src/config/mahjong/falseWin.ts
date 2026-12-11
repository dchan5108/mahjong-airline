/**
 * 詐糊後莊家點計（使用者確認，2026-12-11；開局時由玩家揀）：
 * replay = 莊家、連莊、局數不變；asDraw = 當流局處理；
 * dealerPasses = 莊家詐糊就過莊，閒家詐糊莊家不變。
 */
export const FALSE_WIN_DEALER_OPTIONS = ['replay', 'asDraw', 'dealerPasses'] as const;
export type FalseWinDealer = (typeof FALSE_WIN_DEALER_OPTIONS)[number];
export const FALSE_WIN_DEALER_DEFAULT: FalseWinDealer = 'replay';
