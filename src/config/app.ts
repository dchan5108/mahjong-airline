/** App 層常數。改動前請確認不影響已儲存資料。 */
export const APP_ID = 'mahjong-airlines';
export const TIME_ZONE = 'Asia/Hong_Kong';
export const CURRENCY = 'HKD';
export const LOCALE = 'zh-HK';
export const CENTS_PER_UNIT = 100;

/** 單筆金額及目的地預算上限：HK$10,000,000。 */
export const MAX_AMOUNT_CENTS = 10_000_000 * CENTS_PER_UNIT;
export const MAX_NOTE_LENGTH = 200;
export const MAX_DESTINATION_NAME_LENGTH = 40;
export const MAX_TRIP_DAYS = 60;
export const MAX_NICKNAME_LENGTH = 20;
export const MAX_PLAYER_NAME_LENGTH = 12;
export const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024;

export const RECENT_RECORDS_COUNT = 5;
export const ORIGIN_AIRPORT = 'HKG';

/** 未來航班取消預測 */
/** 推算月數按下一個里程碑自動計，限於以下範圍 */
export const FORECAST_MIN_MONTHS = 12;
export const FORECAST_MAX_MONTHS = 60;
export const FORECAST_HISTORY_MONTHS = 6;
/** 預測時間表最多列出幾程 */
export const FORECAST_MAX_MILESTONES = 6;
