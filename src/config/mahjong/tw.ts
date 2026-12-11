/** 台灣麻將規則常數。來源：[B] zh.wikibooks 臺灣麻將；見 docs/phase0/v1-design.md §3.4、§4.2。 */

/** 底／每台快捷選項（以元計）。 */
export const TW_BASE_PRESETS = [
  { base: 50, perTai: 10 },
  { base: 100, perTai: 20 },
  { base: 200, perTai: 50 },
  { base: 300, perTai: 100 },
] as const;

/** 台數上限選項；0 = 不設上限。 */
export const TW_CAP_OPTIONS = [0, 8, 16, 24] as const;

export const TW_DEFAULTS = { base: 100, perTai: 20, capTai: 0 };

/** 單局台數上限（輸入及備份驗證用）。 */
export const TW_MAX_TAI = 99;
/** 食糊表格台數直列上限（無上限時）。 */
export const TW_PICK_MAX_TAI = 30;
/** 台數快捷鍵。 */
export const TW_QUICK_TAI = [1, 2, 3, 4, 5, 6, 8, 10] as const;
