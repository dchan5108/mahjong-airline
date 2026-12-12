/**
 * 台灣麻將（港式）規則常數。來源：twmahjong.com〈香港人的台灣麻雀番數表（港式）〉，2014-04-17 版。
 * 以「番」計：每次胡牌 = 一底 + 番數 × 每番。內部欄位（perTaiMinor、capTai 等）沿用舊名，避免改資料結構。
 */

/** 底／每番快捷選項（以元計；通常每番 = 一底嘅五分之一）。 */
export const TW_BASE_PRESETS = [
  { base: 10, perTai: 2 },
  { base: 20, perTai: 4 },
  { base: 50, perTai: 10 },
  { base: 100, perTai: 20 },
] as const;

/** 番數上限選項；0 = 不設上限（來源冇上限）。 */
export const TW_CAP_OPTIONS = [0, 50, 100, 150] as const;

export const TW_DEFAULTS = { base: 10, perTai: 2, capTai: 0 };

/** 單局番數上限（輸入及備份驗證用）。 */
export const TW_MAX_FAN = 300;

/** 詐胡：賠三家每家 30 番（來源「詐胡 俾30番 x 3」）；有番數上限就跟上限。 */
export const TW_FALSE_WIN_FAN = 30;

/** 賠付表列出嘅番數。 */
export const TW_TABLE_FAN = [5, 10, 20, 30, 40, 60, 80, 100] as const;
